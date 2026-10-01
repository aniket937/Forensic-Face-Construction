"""Image canonicalisation for the forensic-sketch component models.

The dataset is heterogeneous in a way that matters a great deal to a model, so
this module's whole job is to remove the differences that carry no anatomy.

Two source families live in ``Face Sketch Elements``:

``sketch``
    88 files named ``Group NN.png``. Opaque, white background, sparse dark
    strokes. Median ink coverage ~10%, median stroke width ~5px. The drawing
    spans the whole canvas, so a content crop is a no-op.

``render``
    88 files named ``01.png``-``12.png``. A real alpha channel, tight-cropped,
    solid tonal regions. Median ink coverage ~51%, "stroke width" ~43px, i.e.
    filled blobs rather than strokes.

If those are fed to a network at their native size the model can separate the
families almost perfectly and will spend its capacity learning "200x200 white
canvas" instead of "this is a nose". Everything here exists to stop that.

Normalisation pipeline, applied identically to both families:

1. Decode to RGBA.
2. Decide the family from the alpha channel (not the filename) and build an
   ink mask accordingly.
3. Crop to the ink bounding box plus a small margin.
4. Letterbox into a per-module canvas so aspect ratio is preserved and no
   anatomy is stretched.
5. Emit two channels: a binary stroke map and a white-composited greyscale.

The two channels matter. The stroke map is what a line-art consumer (a person
drawing a face) actually produces, and it is the only informative representation
for the ``render`` family, whose tonal detail is mostly a filled blob. The
greyscale channel preserves information the mask throws away. The encoder gets
both and learns which to trust.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image

# Alpha below this counts as transparent for family detection.
ALPHA_OPAQUE = 250
# Alpha at or above this counts as "real content" inside a render crop.
ALPHA_CONTENT = 200
# Luminance below this counts as ink in an opaque sketch.
INK_LUMA = 200.0

SKETCH = "sketch"
RENDER = "render"

Image.MAX_IMAGE_PIXELS = None  # the head renders are large


@dataclass(frozen=True)
class Canonical:
    """A component image reduced to a fixed per-module canvas.

    Attributes
    ----------
    ink:
        ``(C, H, W)`` float32 in {0, 1}. Channel 0 is the binary stroke map,
        padded with 0. Channel 1 is greyscale composited over white, so
        background is 1.0 and is padded with 1.0.
    family:
        ``"sketch"`` or ``"render"``.
    ink_fraction:
        Fraction of *content* (pre-letterbox) pixels that were ink. Useful for
        diagnostics and for the stroke-width augmentation.
    source_size:
        Original ``(width, height)``.
    content_box:
        ``(x0, y0, x1, y1)`` ink bounding box in the original image, or None
        when the image was blank.
    """

    ink: np.ndarray
    family: str
    ink_fraction: float
    source_size: tuple[int, int]
    content_box: tuple[int, int, int, int] | None


def load_rgba(path: str | Path) -> np.ndarray:
    """Decode a PNG to an ``(H, W, 4)`` uint8 RGBA array."""
    with Image.open(path) as im:
        return np.asarray(im.convert("RGBA"), dtype=np.uint8)


def detect_family(rgba: np.ndarray) -> str:
    """Classify a decoded image as ``sketch`` or ``render``.

    The test is whether the alpha channel carries real information. Opaque
    sketches have a flat alpha of 255 everywhere; renders have genuine
    transparency. Deliberately independent of the filename so that a mislabelled
    file surfaces as a disagreement rather than being silently trusted.
    """
    return SKETCH if int(rgba[..., 3].min()) >= ALPHA_OPAQUE else RENDER


def ink_mask(rgba: np.ndarray, family: str) -> np.ndarray:
    """Build a boolean ink mask appropriate to the image family.

    For renders the mask is coverage, so the bounding box is the crop. For
    sketches it is a luminance threshold, which finds the strokes.
    """
    if family == RENDER:
        return rgba[..., 3] >= ALPHA_CONTENT
    luma = rgba[..., :3].astype(np.float32).mean(axis=2)
    return luma < INK_LUMA


def content_bbox(mask: np.ndarray) -> tuple[int, int, int, int] | None:
    """Tight ``(x0, y0, x1, y1)`` box around True pixels, or None if blank."""
    if not mask.any():
        return None
    rows = np.flatnonzero(mask.any(axis=1))
    cols = np.flatnonzero(mask.any(axis=0))
    return int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1


def crop_ink(
    rgba: np.ndarray, family: str, margin: float = 0.04
) -> tuple[np.ndarray, np.ndarray] | None:
    """Crop ``rgba`` to its ink bounding box plus margin.

    Returns ``(cropped_rgba, cropped_mask)`` where the mask is the ink mask
    re-cropped to match, or ``None`` when the image is blank.
    """
    mask = ink_mask(rgba, family)
    box = content_bbox(mask)
    if box is None:
        return None
    return _crop_with_margin(rgba, mask, box, margin)


def _crop_with_margin(
    rgba: np.ndarray, mask: np.ndarray, box: tuple[int, int, int, int], margin: float
) -> tuple[np.ndarray, np.ndarray]:
    """Crop to ``box`` grown by ``margin`` of its own size, clipped to bounds."""
    x0, y0, x1, y1 = box
    h, w = y1 - y0, x1 - x0
    pad_x, pad_y = int(round(margin * w)), int(round(margin * h))
    cx0 = max(0, x0 - pad_x)
    cy0 = max(0, y0 - pad_y)
    cx1 = min(rgba.shape[1], x1 + pad_x)
    cy1 = min(rgba.shape[0], y1 + pad_y)
    return rgba[cy0:cy1, cx0:cx1], mask[cy0:cy1, cx0:cx1]


def _letterbox(
    arr: np.ndarray, canvas: tuple[int, int], resample: int, pad_value: int
) -> np.ndarray:
    """Resize preserving aspect ratio, centred on a pad_value canvas.

    ``canvas`` is ``(height, width)``. Note the aspect ratio is preserved, so a
    9.7:1 eyebrow render keeps its shape inside a 3.1:1 canvas and is padded
    rather than stretched.
    """
    ch, cw = canvas
    if arr.ndim == 2:
        arr = arr[:, :, None]
    h, w = arr.shape[:2]
    scale = min(ch / h, cw / w)
    nh, nw = max(1, min(ch, int(round(h * scale)))), max(1, min(cw, int(round(w * scale))))
    resized = np.asarray(
        Image.fromarray(arr.squeeze() if arr.shape[2] == 1 else arr).resize(
            (nw, nh), resample
        ),
        dtype=arr.dtype,
    )
    if resized.ndim == 2:
        resized = resized[:, :, None]
    out = np.full((ch, cw, arr.shape[2]), pad_value, dtype=arr.dtype)
    top, left = (ch - nh) // 2, (cw - nw) // 2
    out[top : top + nh, left : left + nw] = resized
    return out


def canonicalise(
    path: str | Path,
    canvas: tuple[int, int],
    margin: float = 0.04,
    resample: int = Image.LANCZOS,
) -> Canonical:
    """Reduce one image to a fixed canvas.

    Parameters
    ----------
    path:
        Image to load.
    canvas:
        Target ``(height, width)``; the per-module size from the configs.
    margin:
        Fractional padding added around the ink bounding box before resizing.
        A little slack stops a stroke clipped exactly at the content edge from
        being cut.
    resample:
        Pillow resampling filter.

    Returns
    -------
    Canonical
        Two-channel float32 array plus provenance. A blank image yields an
        all-background canvas rather than raising, so one bad file cannot abort
        a run; ``content_box`` is None and the caller can filter it.
    """
    rgba = load_rgba(path)
    family = detect_family(rgba)
    mask = ink_mask(rgba, family)
    box = content_bbox(mask)

    if box is None:
        ch, cw = canvas
        blank_ink = np.zeros((2, ch, cw), dtype=np.float32)
        blank_ink[1] = 1.0
        return Canonical(blank_ink, family, 0.0, (rgba.shape[1], rgba.shape[0]), None)

    cropped, cropped_mask = _crop_with_margin(rgba, mask, box, margin)
    ink_fraction = float(cropped_mask.mean())

    # Composite over white so both families share one background convention.
    alpha = cropped[..., 3:4].astype(np.float32) / 255.0
    rgb = cropped[..., :3].astype(np.float32)
    grey = rgb * alpha + 255.0 * (1.0 - alpha)

    mask_ch = _letterbox((cropped_mask * 255).astype(np.uint8), canvas, resample, 0)[..., 0]
    grey_ch = _letterbox(grey.astype(np.uint8), canvas, resample, 255)[..., 0]

    ink = np.stack([mask_ch, grey_ch], axis=0).astype(np.float32) / 255.0
    return Canonical(ink, family, ink_fraction, (rgba.shape[1], rgba.shape[0]), box)
