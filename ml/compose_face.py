"""Random face composition from line-art components.

Builds one face per call by picking one ``Group*.png`` from each component
folder and compositing them in anatomical positions anchored to the head.
Deterministic image composition — no generative model.
"""

from __future__ import annotations

import random
import sys
from datetime import datetime
from pathlib import Path

import numpy as np
from PIL import Image

from ml.imaging import load_rgba
from ml.layout import CANVAS_HEIGHT, CANVAS_WIDTH, SLOT_ORDER


def load_ink_layer(path: str | Path, margin: float = 0.03) -> np.ndarray | None:
    """Load a component and return a cropped RGBA ink layer.

    Ink pixels keep their original stroke colour; everything else is
    transparent (alpha 0). Returns ``None`` for a blank image.
    """
    from ml.imaging import crop_ink, detect_family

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


def _ink_layer_rgba(path: Path, thresh: int = 200) -> np.ndarray | None:
    """Extract dark-on-white ink as RGBA layer."""
    try:
        rg = np.asarray(load_rgba(path))[..., :3]
    except Exception:
        return None
    ink = rg.min(axis=2) < thresh
    if not ink.any():
        return None
    out = np.full((rg.shape[0], rg.shape[1], 4), 0, dtype=np.uint8)
    out[..., :3] = 30
    out[ink, 3] = 255
    return out


def _scale_layer(layer: np.ndarray, tw: float | None = None, th: float | None = None) -> np.ndarray:
    iw, ih = layer.shape[1], layer.shape[0]
    if tw is not None:
        sc = tw / iw
    elif th is not None:
        sc = th / ih
    else:
        return layer
    nw, nh = max(8, int(iw * sc)), max(8, int(ih * sc))
    return np.asarray(Image.fromarray(layer).resize((nw, nh), Image.LANCZOS), dtype=np.uint8)


def _paste(canvas: np.ndarray, layer: np.ndarray, cx: int, cy: int) -> None:
    ih, iw = layer.shape[:2]
    x0, x1 = int(cx - iw / 2), int(cx + iw / 2)
    y0, y1 = int(cy - ih / 2), int(cy + ih / 2)
    H, W = canvas.shape[:2]
    a = layer[..., 3:4].astype(np.float32) / 255.0
    sy0, sy1 = max(0, y0), min(H, y1)
    sx0, sx1 = max(0, x0), min(W, x1)
    ly0, ly1 = max(0, -y0), ih - max(0, y1 - H)
    lx0, lx1 = max(0, -x0), iw - max(0, x1 - W)
    if sy1 <= sy0 or sx1 <= sx0 or ly1 <= ly0 or lx1 <= lx0:
        return
    sub = canvas[sy0:sy1, sx0:sx1]
    s = layer[ly0:ly1, lx0:lx1]
    if sub.shape[:2] != s.shape[:2]:
        return
    sub[..., :3] = (s[..., :3] * a[: sub.shape[0], : sub.shape[1]] + sub[..., :3].astype(np.float32) * (1.0 - a[: sub.shape[0], : sub.shape[1]])).astype(np.uint8)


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
    cx = CANVAS_WIDTH // 2

    def _get_layer(slot: str):
        path = picks.get(slot)
        if path is None:
            return None
        layer = _ink_layer_rgba(path)
        if layer is not None:
            return layer
        # retry with another candidate
        candidates = sorted(p for p in (source_dir / slot).iterdir() if p.name.startswith("Group") and p.suffix == ".png")
        if not candidates:
            return None
        retry = rng.choice(candidates)
        try:
            return _ink_layer_rgba(retry)
        except Exception:
            return None

    # hair back
    hair = _get_layer("hair")
    if hair is not None:
        _paste(canvas, _scale_layer(hair, th=420), cx, 210)

    # head
    head = _get_layer("head")
    if head is not None:
        head_scaled = _scale_layer(head, th=300)
        _paste(canvas, head_scaled, cx, 255)
        ha = head_scaled[..., 3] > 0
        if ha.any():
            ys, xs = np.where(ha)
            top, bot = ys.min(), ys.max()
            ih = head_scaled.shape[0]
            face_top = 255 - ih // 2 + top
            face_h = bot - top
            face_w = ih * 0.72

            def yf(f): return int(face_top + f * face_h)

            for slot, fr_y, fw_ratio in [
                ("eyebrows", 0.30, 0.50),
                ("eyes", 0.40, 0.55),
                ("nose", 0.52, 0.26),
                ("mustach", 0.62, 0.45),
                ("lips", 0.72, 0.44),
                ("more", 0.75, 0.60),
            ]:
                layer = _get_layer(slot)
                if layer is not None:
                    _paste(canvas, _scale_layer(layer, tw=fw_ratio * face_w), cx, yf(fr_y))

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
