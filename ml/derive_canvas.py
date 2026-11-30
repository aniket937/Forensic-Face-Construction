"""Regenerate ``ml/configs/*.json`` from the dataset.

Run this after adding or replacing images:

    python ml/derive_canvas.py

It measures the content bounding box of every image, separates the two source
families, and picks a per-module canvas that suits both. The rule is the
geometric mean of the two families' aspect ratios rather than, say, the median
of all images, because the two families disagree sharply: eyebrow renders are
9.7:1 while eyebrow sketches are 1:1. Taking a plain median would silently
favour whichever family has more images.

The geometric mean is a hedge, not an optimum. It keeps a 9.7:1 render legible
inside a 3.1:1 canvas by letterboxing rather than stretching, and keeps a 1:1
sketch from being crushed into a strip. It is a compromise and the per-module
``aspect_geo`` field records how large the disagreement was, so a module where
the compromise is worst is easy to spot.
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

from . import registry
from .imaging import RENDER, SKETCH, content_bbox, detect_family, ink_mask

SOURCE = Path(__file__).resolve().parent.parent / "Face Sketch Elements"
CONFIG_DIR = Path(__file__).resolve().parent / "configs"

# Long side of the canvas, rounded to a multiple of 32 and clamped. 32 keeps the
# stride-8 encoder from collapsing a thin component to a 1-pixel feature map.
LONG_MIN, LONG_MAX, ROUND = 96, 224, 32


def _round32(value: float, lo: int = 32, hi: int = 256) -> int:
    return int(np.clip(round(value / ROUND) * ROUND, lo, hi))


def profile() -> dict[str, dict[str, list[tuple[int, int]]]]:
    """Content bounding boxes per module, split by source family."""
    if not SOURCE.exists():
        raise FileNotFoundError(f"dataset not found: {SOURCE}")
    table: dict[str, dict[str, list[tuple[int, int]]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for path in sorted(SOURCE.rglob("*.png")):
        if path.parent.name not in registry.MODULE_ORDER:
            continue
        with Image.open(path) as im:
            rgba = np.asarray(im.convert("RGBA"), dtype=np.uint8)
        family = detect_family(rgba)
        mask = ink_mask(rgba, family)
        if not mask.any():
            continue
        rows = np.flatnonzero(mask.any(axis=1))
        cols = np.flatnonzero(mask.any(axis=0))
        table[path.parent.name][family].append(
            (int(cols[-1] - cols[0] + 1), int(rows[-1] - rows[0] + 1))
        )
    return table


def derive_canvas(
    sketch_boxes: list[tuple[int, int]], render_boxes: list[tuple[int, int]]
) -> tuple[int, int, dict[str, float]]:
    """Pick ``(height, width)`` for one module from both families' geometry."""
    def median_ar(boxes: list[tuple[int, int]]) -> float:
        if not boxes:
            return 1.0
        return float(np.median([w / h for w, h in boxes]))

    ar_sketch = median_ar(sketch_boxes)
    ar_render = median_ar(render_boxes)
    geo = float(np.sqrt(ar_sketch * ar_render))

    combined = sketch_boxes + render_boxes
    long_side = _round32(float(np.median([max(w, h) for w, h in combined])), LONG_MIN, LONG_MAX)
    if geo >= 1:
        height, width = long_side, _round32(long_side * geo)
    else:
        height, width = _round32(long_side / geo), long_side
    stats = {
        "aspect_sketch": round(ar_sketch, 4),
        "aspect_render": round(ar_render, 4),
        "aspect_geo": round(geo, 4),
    }
    return height, width, stats


def main() -> None:
    table = profile()
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)

    print(f"{'module':<10}{'sketch':>8}{'render':>8}{'ar_sk':>8}{'ar_rn':>8}{'ar_geo':>8}  canvas HxW")
    print("-" * 70)
    written: list[Path] = []
    for name in registry.MODULE_ORDER:
        entry = table.get(name, {})
        sketch_boxes, render_boxes = entry.get(SKETCH, []), entry.get(RENDER, [])
        if not sketch_boxes and not render_boxes:
            print(f"{name:<10}  no images found, keeping existing config")
            continue
        height, width, stats = derive_canvas(sketch_boxes, render_boxes)
        existing = {}
        path = CONFIG_DIR / f"{name}.json"
        if path.exists():
            existing = json.loads(path.read_text())
        config = {
            "module": name,
            "description": existing.get("description")
            or registry._DEFAULTS[name]["description"],
            "canvas_h": height,
            "canvas_w": width,
            "n_sketch": len(sketch_boxes),
            "n_render": len(render_boxes),
            **stats,
            "flip_ok": existing.get("flip_ok", registry._DEFAULTS[name]["flip_ok"]),
            "rotate_deg": existing.get("rotate_deg", registry._DEFAULTS[name]["rotate_deg"]),
            "scale_jitter": existing.get(
                "scale_jitter", registry._DEFAULTS[name]["scale_jitter"]
            ),
            "training": existing.get("training", DEFAULT_TRAINING),
        }
        path.write_text(json.dumps(config, indent=2) + "\n")
        written.append(path)
        print(
            f"{name:<10}{len(sketch_boxes):>8}{len(render_boxes):>8}"
            f"{stats['aspect_sketch']:>8.2f}{stats['aspect_render']:>8.2f}"
            f"{stats['aspect_geo']:>8.2f}  {height} x {width}"
        )

    shared_path = CONFIG_DIR / "shared.json"
    shared = json.loads(shared_path.read_text()) if shared_path.exists() else {}
    shared.setdefault("encoder", DEFAULT_ENCODER)
    shared.setdefault("training", DEFAULT_TRAINING)
    shared_path.write_text(json.dumps(shared, indent=2) + "\n")

    print(f"\nwrote {len(written)} module configs and {shared_path.name} to {CONFIG_DIR}")


# Measured, not guessed. On 121 training images, width 8 / embed 64 reached
# validation macro-AUROC 0.835 against 0.739 for width 16 / embed 128. With so
# little data the binding constraint is capacity, not expressiveness, and the
# wider net simply memorised. Raise these only when the dataset grows.
DEFAULT_ENCODER = {
    "width": 8,
    "embed_dim": 64,
    "dropout": 0.5,
    "in_channels": 2,
    "stem_kernel": 5,
}

DEFAULT_TRAINING = {
    "epochs": 60,
    "batch_size": 16,
    "lr_encoder": 0.001,
    "lr_head": 0.003,
    "weight_decay": 0.001,
    "patience": 15,
    "blank_p": 0.0,
    "pos_weight": "auto",
    "label_smoothing": 0.0,
}


if __name__ == "__main__":
    main()
