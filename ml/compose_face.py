"""Random face composition from line-art components.

Builds one face per call by picking one ``Group*.png`` from each component
folder, extracting its ink layer, and pasting the layers into their layout
bands on a white canvas. Deterministic image composition — no generative model.
"""

from __future__ import annotations

import random
import sys
from datetime import datetime
from pathlib import Path

import numpy as np
from PIL import Image

from ml.imaging import crop_ink, detect_family, load_rgba
from ml.layout import CANVAS_HEIGHT, CANVAS_WIDTH, SLOT_ORDER, band_bounds


def load_ink_layer(path: str | Path, margin: float = 0.03) -> np.ndarray | None:
    """Load a component and return a cropped RGBA ink layer.

    Ink pixels keep their original stroke colour; everything else is
    transparent (alpha 0). Returns ``None`` for a blank image.
    """
    rgba = load_rgba(path)
    family = detect_family(rgba)
    cropped = crop_ink(rgba, family, margin)
    if cropped is None:
        return None
    cropped_rgba, mask = cropped
    out = cropped_rgba.copy()
    out[..., 3] = np.where(mask, 255, 0).astype(np.uint8)
    out[~mask] = 0
    return out


def fit_to_box(layer: np.ndarray, max_w: int, max_h: int) -> np.ndarray:
    """Resize ``layer`` preserving aspect ratio to fit inside ``(max_w, max_h)``."""
    h, w = layer.shape[:2]
    scale = min(max_w / w, max_h / h)
    new_w, new_h = max(1, round(w * scale)), max(1, round(h * scale))
    if (new_w, new_h) == (w, h):
        return layer
    return np.asarray(Image.fromarray(layer).resize((new_w, new_h), Image.LANCZOS), dtype=np.uint8)


def pick_components(
    source_dir: Path,
    rng: random.Random,
    include_mustach: bool | None = None,
    include_more: bool | None = None,
) -> dict[str, Path]:
    """Pick one ``Group*.png`` per slot, honouring force flags.

    A slot with no ``Group*.png`` files is skipped entirely. Optional slots are
    kept when their force flag is set, dropped when unset, otherwise decided by
    ``rng`` against ``Slot.default_present``.
    """
    picks: dict[str, Path] = {}
    for slot in SLOT_ORDER:
        folder = source_dir / slot.name
        if not folder.is_dir():
            continue
        files = sorted(p for p in folder.iterdir() if p.name.startswith("Group") and p.suffix == ".png")
        if not files:
            continue
        if slot.default_present < 1.0:
            if slot.name == "mustach":
                keep = rng.random() < slot.default_present if include_mustach is None else include_mustach
            else:  # more
                keep = rng.random() < slot.default_present if include_more is None else include_more
            if not keep:
                continue
        picks[slot.name] = rng.choice(files)
    return picks


def paste_centered(canvas: np.ndarray, layer: np.ndarray, y0: int, y1: int) -> None:
    """Alpha-composite ``layer`` horizontally centred inside band ``(y0, y1)``."""
    h, w = layer.shape[:2]
    band_h = y1 - y0
    x = (canvas.shape[1] - w) // 2
    y = y0 + max(0, (band_h - h) // 2)
    alpha = layer[..., 3:4].astype(np.float32) / 255.0
    region = canvas[y : y + h, x : x + w]
    blended = layer[..., :3] * alpha + region[..., :3] * (1.0 - alpha)
    canvas[y : y + h, x : x + w, :3] = blended.astype(np.uint8)
    canvas[y : y + h, x : x + w, 3] = 255


def tighten(canvas: np.ndarray, margin_px: int = 8) -> tuple[np.ndarray, bool]:
    """Crop canvas to the ink bounding box plus margin. Returns ``(crop, has_ink)``."""
    from ml.imaging import content_bbox

    ink = canvas[..., :3].min(axis=2) < 250
    box = content_bbox(ink)
    if box is None:
        return canvas, False
    x0, y0, x1, y1 = box
    x0, y0 = max(0, x0 - margin_px), max(0, y0 - margin_px)
    x1, y1 = min(canvas.shape[1], x1 + margin_px), min(canvas.shape[0], y1 + margin_px)
    return canvas[y0:y1, x0:x1].copy(), True


def compose(
    source_dir: str | Path,
    *,
    seed: int,
    include_mustach: bool | None = None,
    include_more: bool | None = None,
    out: str | Path | None = None,
) -> tuple[Path, dict]:
    """Build one random face from ``source_dir`` and save it.

    Returns ``(saved_path, metadata)``. ``seed`` reproduces the exact face when
    combined with the same source directory.
    """
    source_dir = Path(source_dir)
    rng = random.Random(seed)
    picks = pick_components(source_dir, rng, include_mustach, include_more)

    canvas = np.full((CANVAS_HEIGHT, CANVAS_WIDTH, 4), 255, dtype=np.uint8)
    for name, y0, y1 in band_bounds():
        path = picks.get(name)
        if path is None:
            continue
        try:
            layer = load_ink_layer(path)
        except (OSError, ValueError):
            layer = None
        if layer is None:
            candidates = sorted(
                p for p in (source_dir / name).iterdir() if p.name.startswith("Group") and p.suffix == ".png"
            )
            if not candidates:
                continue
            retry = rng.choice(candidates)
            try:
                layer = load_ink_layer(retry)
            except (OSError, ValueError):
                continue
            if layer is None:
                continue
        band_h = y1 - y0
        fitted = fit_to_box(layer, CANVAS_WIDTH, band_h)
        paste_centered(canvas, fitted, y0, y0 + band_h)

    final, has_ink = tighten(canvas)

    if out is None:
        out = Path("artifacts") / "faces" / f"face_{datetime.now():%Y%m%d_%H%M%S}.png"
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(final).save(out)

    meta = {
        "seed": seed,
        "out": str(out),
        "blank": not has_ink,
        "picks": {name: str(p) for name, p in picks.items()},
    }
    if not has_ink:
        print(f"WARNING: no ink in any component; wrote blank face {out}", file=sys.stderr)
    return out, meta


def main(argv: list[str] | None = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(description="Compose one random line-art face.")
    parser.add_argument("source", nargs="?", default="Face Sketch Elements", help="component source dir")
    parser.add_argument("--seed", type=int, default=None, help="reproduce a specific face")
    parser.add_argument("--out", type=Path, default=None, help="output PNG path")
    g = parser.add_mutually_exclusive_group()
    g.add_argument("--include-mustach", dest="include_mustach", action="store_true", default=None)
    g.add_argument("--no-mustach", dest="include_mustach", action="store_false", default=None)
    g2 = parser.add_mutually_exclusive_group()
    g2.add_argument("--include-more", dest="include_more", action="store_true", default=None)
    g2.add_argument("--no-more", dest="include_more", action="store_false", default=None)
    parser.set_defaults(include_mustach=None, include_more=None)
    args = parser.parse_args(argv)

    seed = args.seed if args.seed is not None else random.SystemRandom().randrange(1 << 31)
    path, meta = compose(
        args.source,
        seed=seed,
        include_mustach=args.include_mustach,
        include_more=args.include_more,
        out=args.out,
    )
    print(f"saved {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
