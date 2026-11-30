"""Run a trained model on new images.

    python ml/predict.py --checkpoint artifacts/modules/model_joint_both.pt IMAGE
    python ml/predict.py --checkpoint ... --module nose --module lips face.png
    python ml/predict.py --checkpoint ... --show face.png

Each image is canonicalised into every module's canvas and scored by all eight
heads, so one image is tested against every component. That is the point of
independent sigmoid heads: a sketch with no accessory present should score low on
``more`` and high on nothing, rather than being forced to pick a winner.

Thresholds come from the checkpoint's validation run when available, and fall
back to 0.5 otherwise. The printed confidence is the raw sigmoid score, not a
calibrated probability, so treat it as a ranking signal.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import torch
from PIL import Image

from . import data, metrics, models, registry
from .imaging import canonicalise, detect_family, ink_mask

REPO = Path(__file__).resolve().parent.parent
IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff", ".webp"}


def collect_inputs(target: Path) -> list[Path]:
    """Expand a file or directory into a sorted list of images."""
    if target.is_file():
        return [target]
    if target.is_dir():
        return sorted(
            p for p in target.rglob("*") if p.suffix.lower() in IMAGE_SUFFIXES
        )
    raise SystemExit(f"no such file or directory: {target}")


def describe(path: Path) -> str:
    """One-line provenance summary for an input image."""
    with Image.open(path) as im:
        rgba = np.asarray(im.convert("RGBA"), dtype=np.uint8)
    family = detect_family(rgba)
    mask = ink_mask(rgba, family)
    coverage = float(mask.mean()) if mask.any() else 0.0
    return (
        f"{path.name}: {rgba.shape[1]}x{rgba.shape[0]}  family={family}  "
        f"ink coverage {coverage:.1%}"
    )


@torch.no_grad()
def score(model: models.ComponentHeads, paths: list[Path], batch: int = 16) -> np.ndarray:
    """Score every input against every head, in a single flat pass."""
    output: list[np.ndarray] = []
    for start in range(0, len(paths), batch):
        chunk = paths[start : start + batch]
        # Inputs have mixed sizes, so score one at a time and stack the results.
        for path in chunk:
            row = np.zeros(len(registry.MODULE_ORDER), dtype=np.float64)
            rgba = np.asarray(Image.open(path).convert("RGBA"), dtype=np.uint8)
            family = detect_family(rgba)
            mask = ink_mask(rgba, family)
            if not mask.any():
                output.append(row)
                continue
            for index, module in enumerate(registry.MODULE_ORDER):
                canvas = registry.spec(module).canvas
                ink = canonicalise(path, canvas).ink
                logit = model(torch.from_numpy(ink).unsqueeze(0))[0, index].item()
                row[index] = metrics.sigmoid(np.array([logit]))[0]
            output.append(row)
    return np.stack(output) if output else np.zeros((0, len(registry.MODULE_ORDER)))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0] if __doc__ else None)
    p.add_argument("input", help="image file or directory")
    p.add_argument(
        "--checkpoint",
        default=str(REPO / "artifacts" / "modules" / "model_joint_both.pt"),
    )
    p.add_argument(
        "--module",
        action="append",
        choices=list(registry.MODULE_ORDER),
        help="Only report these modules. Repeatable.",
    )
    p.add_argument("--threshold", type=float, default=None)
    p.add_argument("--show", action="store_true", help="Show every head, not just hits.")
    p.add_argument("--top", type=int, default=3, help="How many ranked modules to show.")
    args = p.parse_args()

    checkpoint = Path(args.checkpoint)
    if not checkpoint.exists():
        raise SystemExit(
            f"checkpoint not found: {checkpoint}\nTrain one first:\n"
            f"  python ml/train.py"
        )
    model, meta = models.load_checkpoint(checkpoint)
    paths = collect_inputs(Path(args.input))
    if not paths:
        raise SystemExit(f"no images found under {args.input}")

    metrics_path = checkpoint.with_suffix(".metrics.json")
    thresholds = np.full(len(registry.MODULE_ORDER), args.threshold or 0.5)
    if args.threshold is None and metrics_path.exists():
        stored = json.loads(metrics_path.read_text())["reports"].get("valid", {})
        stored_thresholds = stored.get("thresholds", {})
        for i, name in enumerate(registry.MODULE_ORDER):
            if name in stored_thresholds:
                thresholds[i] = stored_thresholds[name]

    print(f"checkpoint {checkpoint.name}  "
          f"trained on {', '.join(meta.get('modules_trained', [])) or 'all modules'}")
    print(f"thresholds from {'stored validation run' if metrics_path.exists() else 'default 0.5'}")
    shown = args.module or list(registry.MODULE_ORDER)
    indices = [registry.MODULE_ORDER.index(m) for m in shown]

    for path in paths:
        scores = score(model, [path])[0]
        print(f"\n{describe(path)}")
        ranked = sorted(indices, key=lambda i: scores[i], reverse=True)
        for i in ranked[: args.top if not args.show else len(indices)]:
            name = registry.MODULE_ORDER[i]
            flag = "HIT " if scores[i] >= thresholds[i] else "    "
            print(f"  {flag}{name:<10} score {scores[i]:.3f}  (threshold {thresholds[i]:.2f})")
        if not args.show:
            best = scores[ranked[0]]
            if best < thresholds[ranked[0]]:
                print("  no head passed its threshold")


if __name__ == "__main__":
    main()
