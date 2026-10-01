import numpy as np
from pathlib import Path
from PIL import Image

from ml.compose_face import fit_to_box, load_ink_layer
from ml.imaging import crop_ink, SKETCH, RENDER


def _tmp_png(tmp_path, rgba):
    Image.fromarray(rgba).save(tmp_path / "component.png")
    return tmp_path / "component.png"


def _sketch_rgba(w=40, h=50):
    # An outline stroke, not a solid block: real components are sparse strokes,
    # and a fill would make the ink exactly equal its own bounding box so the
    # cropped mask could never contain background.
    rgba = np.full((h, w, 4), 255, dtype=np.uint8)
    rgba[10:40, 5:30] = [20, 20, 20, 255]
    rgba[11:39, 6:29] = 255
    return rgba


def test_crop_ink_returns_box_and_mask():
    rgba = _sketch_rgba()
    result = crop_ink(rgba, SKETCH, margin=0.0)
    assert result is not None
    cropped, mask = result
    assert cropped.shape[:2] == (30, 25)
    assert mask.shape == cropped.shape[:2]
    assert bool(mask.min() == 0) and bool(mask.max() == 1)


def test_crop_ink_blank_returns_none():
    blank = np.full((40, 50, 4), 255, dtype=np.uint8)
    assert crop_ink(blank, SKETCH) is None


def test_load_ink_layer_transparent_background():
    path = _tmp_png(Path("/tmp"), _sketch_rgba())
    layer = load_ink_layer(path)
    assert layer is not None and layer.ndim == 3 and layer.shape[2] == 4
    ink_pixels = layer[..., 3] > 0
    assert ink_pixels.sum() > 0
    bg = layer[..., 3] == 0
    assert bg.sum() > 0


def test_fit_to_box_preserves_aspect():
    layer = np.zeros((200, 100, 4), dtype=np.uint8)
    out = fit_to_box(layer, 50, 100)
    h, w = out.shape[:2]
    assert round(w / h, 2) == round(100 / 200, 2)
    assert w <= 50 and h <= 100


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"PASS {name}")
    print("ALL PASS")