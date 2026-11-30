"""Score images with the classical HOG + SVM model.

This is the model that actually works on this dataset: it scored 1.000 test
argmax against the CNN's 0.500, because the component crops are separable by
their geometry and HOG encodes that directly. Use this for real predictions and
treat ``ml/predict.py`` (the CNN) as the experimental one.

    python ml/predict_hog.py "Face Sketch Elements/nose/Group 53.png"
    python ml/predict_hog.py "Face Sketch Elements/" --show

The fitted estimator is written by ``ml/baseline.py`` to
``artifacts/baseline_hog_svm_both.joblib``. If that file is missing, run
``python ml/baseline.py`` first.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import joblib
import numpy as np
from PIL import Image

if __package__ in (None, ""):  # allow "python ml/predict_hog.py"
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from ml import registry
from ml.baseline import _grey, hog
from ml.imaging import canonicalise, detect_family, ink_mask
from ml.predict import collect_inputs, describe

ARTIFACTS = Path(__file__).resolve().parent.parent / "artifacts"
DEFAULT_MODEL = ARTIFACTS / "baseline_hog_svm_both.joblib"


def load_model(path: Path) -> dict:
    if not path.exists():
        raise SystemExit(
            f"missing {path}\nRun 'python ml/baseline.py' once to fit and save it."
        )
    return joblib.load(path)


def features_for(path: Path, hog_size: int) -> np.ndarray:
    """Must mirror ml.baseline.build_matrix exactly or features won't match."""
    ink = canonicalise(path, (hog_size, hog_size)).ink
    return hog(_grey(ink)).reshape(1, -1)


def score_one(estimator: dict, path: Path) -> np.ndarray:
    """One-vs-rest probability per head for a single image."""
    with Image.open(path) as im:
        rgba = np.asarray(im.convert("RGBA"), dtype=np.uint8)
    family = detect_family(rgba)
    if not ink_mask(rgba, family).any():
        return np.zeros(len(registry.MODULE_ORDER), dtype=np.float64)
    features = features_for(path, estimator["hog_size"])
    proba = estimator["estimator"].predict_proba(features)[0]
    full = np.zeros(len(registry.MODULE_ORDER), dtype=np.float64)
    for i, module in enumerate(registry.MODULE_ORDER):
        if i in estimator["classes"]:
            full[i] = proba[list(estimator["classes"]).index(i)]
    return full


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0] if __doc__ else None)
    p.add_argument("input", help="image file or directory")
    p.add_argument("--model", default=str(DEFAULT_MODEL), help="fitted .joblib model")
    p.add_argument("--threshold", type=float, default=None, help="override hit threshold")
    p.add_argument("--show", action="store_true", help="list every head, not just hits")
    p.add_argument("--top", type=int, default=5, help="how many ranked modules to show")
    args = p.parse_args()

    estimator = load_model(Path(args.model))
    thresholds = np.asarray(estimator["thresholds"], dtype=np.float64)
    if args.threshold is not None:
        thresholds = np.full(len(registry.MODULE_ORDER), args.threshold)

    paths = collect_inputs(Path(args.input))
    print(f"HOG + SVM   params {estimator['params']}   features {estimator['hog_size']}px")
    print("thresholds from the stored validation run\n")

    for path in paths:
        scores = score_one(estimator, path)
        print(describe(path))
        order = np.argsort(-scores)
        for i in order[: args.top if not args.show else len(order)]:
            module = registry.MODULE_ORDER[i]
            thr = thresholds[i]
            hit = "HIT" if scores[i] >= thr else "   "
            print(
                f"  {hit} {module:<9} score {scores[i]:.3f}  (threshold {thr:.2f})"
            )
        if not args.show:
            hits = [
                registry.MODULE_ORDER[i]
                for i in range(len(scores))
                if scores[i] >= thresholds[i]
            ]
            if not hits:
                best = registry.MODULE_ORDER[int(order[0])]
                print(
                    f"  no head passed its threshold   (highest was {best} "
                    f"{scores[order[0]]:.3f})"
                )
        print()


if __name__ == "__main__":
    main()
