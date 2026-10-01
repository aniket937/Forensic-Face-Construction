"""Random face composition from line-art components.

Builds one face per call by picking one ``Group*.png`` from each component
folder, extracting its ink layer, and pasting the layers into their layout
bands on a white canvas. Deterministic image composition — no generative model.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

from ml.imaging import crop_ink, detect_family, load_rgba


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