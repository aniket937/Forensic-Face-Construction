"""Improved face composition with better alignment."""
from __future__ import annotations

import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from ml.imaging import load_rgba
from ml.layout import CANVAS_HEIGHT, CANVAS_WIDTH, SLOT_ORDER


def pick_components(
    source_dir: Path,
    rng: random.Random,
    include_mustach: bool | None = None,
    include_more: bool | None = None,
) -> dict[str, Path]:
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
            else:
                keep = rng.random() < slot.default_present if include_more is None else include_more
            if not keep:
                continue
        picks[slot.name] = rng.choice(files)
    return picks


def _ink_layer_rgba(path: Path, thresh: int = 180) -> np.ndarray | None:
    try:
        rg = np.asarray(load_rgba(path))[..., :3]
    except Exception:
        return None
    ink = rg.min(axis=2) < thresh
    if ink.sum() == 0:
        return None
    out = np.full((rg.shape[0], rg.shape[1], 4), 0, dtype=np.uint8)
    out[..., :3] = 20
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
    nw, nh = max(4, int(iw * sc)), max(4, int(ih * sc))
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
    sa = a[: sub.shape[0], : sub.shape[1]]
    sub[..., :3] = (s[..., :3] * sa + sub[..., :3].astype(np.float32) * (1.0 - sa)).astype(np.uint8)


def compose_improved(source_dir: str | Path, seed: int, out: str | Path):
    source_dir = Path(source_dir)
    rng = random.Random(seed)
    picks = pick_components(source_dir, rng, include_mustach=True, include_more=False)
    
    canvas = np.full((500, 420, 4), 255, dtype=np.uint8)
    cx = 210
    
    def _get_layer(slot: str):
        path = picks.get(slot)
        if not path:
            return None
        return _ink_layer_rgba(path)
    
    # Layer order
    hair = _get_layer('hair')
    if hair is not None:
        _paste(canvas, _scale_layer(hair, th=380), cx, 200)
    
    head = _get_layer('head')
    if head is not None:
        head_scaled = _scale_layer(head, th=320)
        _paste(canvas, head_scaled, cx, 250)
        ha = head_scaled[..., 3] > 0
        if ha.sum() > 0:
            ys, xs = np.where(ha)
            top, bot = int(ys.min()), int(ys.max())
            ih = head_scaled.shape[0]
            face_top = 250 - ih // 2 + top
            face_h = bot - top
            face_w = float(min(int(xs.max()) - int(xs.min()), int(ih * 0.6)))
            
            def yf(f): return int(face_top + f * face_h)
            
            eb = _get_layer('eyebrows')
            if eb is not None:
                _paste(canvas, _scale_layer(eb, tw=face_w * 0.5), cx, yf(0.28))
            eyes = _get_layer('eyes')
            if eyes is not None:
                _paste(canvas, _scale_layer(eyes, tw=face_w * 0.55), cx, yf(0.38))
            nose = _get_layer('nose')
            if nose is not None:
                _paste(canvas, _scale_layer(nose, tw=face_w * 0.28), cx, yf(0.52))
            must = _get_layer('mustach')
            if must is not None:
                _paste(canvas, _scale_layer(must, tw=face_w * 0.4), cx, yf(0.62))
            lips = _get_layer('lips')
            if lips is not None:
                _paste(canvas, _scale_layer(lips, tw=face_w * 0.42), cx, yf(0.72))
    
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(canvas).save(out)
    return out

if __name__ == '__main__':
    compose_improved('Face Sketch Elements', random.randint(1,100000), 'test.png')
    print('done')
