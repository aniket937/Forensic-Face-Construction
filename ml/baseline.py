"""Classical HOG + SVM baseline.

This exists to keep the report honest. With 176 images a hand-crafted descriptor
and an RBF kernel is a genuinely strong classifier, and a small CNN frequently
loses to it. Reporting only the CNN number would be a disservice to whoever reads
the project, so this script trains on exactly the same split, uses exactly the
same metrics code, and prints a comparison.

If the baseline wins, that is a finding, not a failure. The CNN's value would
then be as a feature extractor for a downstream task rather than as a
classifier in its own right.

Deviation from the CNN pipeline
-------------------------------
The CNN keeps each module on its own aspect-correct canvas. HOG block counts
depend on image size, so a single feature vector per image is only possible if
every image is the same size. The baseline therefore resizes everything to a
common 64x64 greyscale, which discards the per-module aspect information the CNN
gets. That handicap is stated here rather than buried: part of any gap between
the two is this, not model quality.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import joblib
import numpy as np
from PIL import Image
from sklearn.model_selection import GridSearchCV
from sklearn.svm import SVC

from . import data, metrics, registry
from .imaging import canonicalise

OUT_DIR = Path(__file__).resolve().parent.parent / "artifacts"
HOG_SIZE = 64
CELL = 8
ORIENTATION_BINS = 9


def _grey(ink: np.ndarray, size: int = HOG_SIZE) -> np.ndarray:
    """Reduce a (2, H, W) canonical array to a size x size ink greyscale."""
    grey = ink[1]
    mask = ink[0]
    # Prefer the stroke map, but fall back to tone where the mask is a solid
    # blob (the render family), which carries the only information there.
    if mask.mean() > 0.5:
        grey = 1.0 - mask
    resized = np.asarray(
        Image.fromarray((grey * 255).astype(np.uint8)).resize(
            (size, size), Image.BILINEAR
        ),
        dtype=np.float32,
    ) / 255.0
    return 1.0 - resized  # ink bright, background dark


def hog(image: np.ndarray, cell: int = CELL, bins: int = ORIENTATION_BINS) -> np.ndarray:
    """Histogram of Oriented Gradients, computed with numpy.

    Standard formulation: cell-wise orientation histograms, then per-block L2
    normalisation over 2x2 cells. The L2-Hys variant is not used because it
    clips rather than normalises, and the extra nonlinearity buys nothing on a
    dataset this small.
    """
    gy, gx = np.gradient(image)
    magnitude = np.hypot(gx, gy)
    # Unsigned orientation in [0, pi): line art has no meaningful stroke
    # direction, so signed angles only split stroke contrast across bins.
    angle = np.arctan2(gy, gx) % np.pi
    bin_index = np.minimum((angle / (np.pi / bins)).astype(np.int32), bins - 1)

    h, w = image.shape
    ny, nx = h // cell, w // cell
    cells = np.zeros((ny, nx, bins), dtype=np.float32)
    for by in range(ny):
        for bx in range(nx):
            block = bin_index[by * cell : (by + 1) * cell, bx * cell : (bx + 1) * cell]
            weight = magnitude[by * cell : (by + 1) * cell, bx * cell : (bx + 1) * cell]
            for b in range(bins):
                cells[by, bx, b] = weight[block == b].sum()
    return _normalise_blocks(cells)


def _normalise_blocks(cells: np.ndarray) -> np.ndarray:
    """L2-normalise over 2x2 cell windows, returning a flat vector."""
    ny, nx, bins = cells.shape
    out = np.zeros((max(1, ny - 1), max(1, nx - 1), bins * 4), dtype=np.float32)
    for y in range(out.shape[0]):
        for x in range(out.shape[1]):
            window = cells[y : y + 2, x : x + 2, :].reshape(-1)
            norm = np.sqrt((window**2).sum())
            out[y, x] = window / norm if norm > 1e-6 else window
    return out.reshape(-1)


def build_matrix(
    samples: list[data.Sample], family: str = "both"
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Feature matrix and labels for a list of samples."""
    features, labels, families, groups, splits = [], [], [], [], []
    for sample in samples:
        ink = canonicalise(sample.path, (HOG_SIZE, HOG_SIZE)).ink
        features.append(hog(_grey(ink)))
        labels.append(sample.label)
        families.append(data.load_canonical(sample).family)
        groups.append(sample.group)
        splits.append(sample.split)
    return (
        np.stack(features),
        np.array(labels),
        np.array(families),
        np.array(groups),
        np.array(splits),
    )


def run(args: argparse.Namespace) -> dict:
    samples = data.read_samples(family=args.family)
    X, y, families, groups, splits = build_matrix(samples, args.family)
    is_train = splits == "train"
    is_valid = splits == "valid"
    is_test = splits == "test"
    print(
        f"HOG features: {X.shape[1]} dims   "
        f"train {int(is_train.sum())}  valid {int(is_valid.sum())}  test {int(is_test.sum())}"
    )

    grid = GridSearchCV(
        SVC(kernel="rbf", probability=True, class_weight="balanced"),
        {"C": [1.0, 10.0, 100.0], "gamma": ["scale", 0.01, 0.1]},
        cv=3,
        n_jobs=-1,
    )
    grid.fit(X[is_train], y[is_train])
    print(f"best params: {grid.best_params_}   cv score {grid.best_score_:.3f}")

    def predict(mask: np.ndarray) -> metrics.Predictions:
        probs = grid.predict_proba(X[mask])
        # One-vs-rest probabilities for all 8 heads, so the identical metrics
        # code used for the CNN applies unchanged.
        full = np.zeros((int(mask.sum()), len(registry.MODULE_ORDER)))
        for i, module in enumerate(registry.MODULE_ORDER):
            j = list(grid.classes_).index(i) if i in grid.classes_ else None
            if j is not None:
                full[:, i] = probs[:, j]
        return metrics.Predictions(
            probs=full, labels=y[mask], families=families[mask],
            modules=np.array([registry.MODULE_ORDER[i] for i in y[mask]]),
            groups=groups[mask],
        )

    valid_pred = predict(is_valid)
    thresholds = metrics.tune_thresholds(valid_pred.probs, valid_pred.labels)
    reports = {}
    for split_name, mask in (("valid", is_valid), ("test", is_test)):
        pred = predict(mask)
        report = metrics.evaluate(pred, thresholds, split=split_name)
        reports[split_name] = report.to_dict()
        print()
        print(metrics.format_report(report, show_confusion=True))

    out = OUT_DIR / f"baseline_hog_svm_{args.family}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        json.dumps(
            {"feature": "HOG", "dims": int(X.shape[1]), "params": grid.best_params_,
             "cv_score": float(grid.best_score_), "reports": reports}, indent=2
        )
    )
    print(f"\nwrote {out}")

    # Persist the fitted estimator and the validation-tuned thresholds. The SVM
    # is the model that actually works on this dataset, so it has to be usable
    # on new images without refitting from scratch every time.
    model_path = OUT_DIR / f"baseline_hog_svm_{args.family}.joblib"
    joblib.dump(
        {
            "estimator": grid.best_estimator_,
            "params": grid.best_params_,
            "classes": list(grid.classes_),
            "thresholds": thresholds,
            "hog_size": HOG_SIZE,
            "cell": CELL,
            "orientation_bins": ORIENTATION_BINS,
        },
        model_path,
    )
    print(f"wrote {model_path}   (use with: python ml/predict_hog.py <image>)")
    return reports


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        description="Train the classical HOG + RBF-SVM reference model."
    )
    p.add_argument("--family", choices=["both", "sketch", "render"], default="both")
    return p


def main() -> None:
    run(build_parser().parse_args())


if __name__ == "__main__":
    main()
