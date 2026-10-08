import hashlib
import random
import subprocess
import sys

import numpy as np
from pathlib import Path
from PIL import Image

from ml.compose_face import compose, fit_to_box, load_ink_layer, pick_components
from ml.imaging import crop_ink, SKETCH, RENDER
from ml.layout import SLOT_ORDER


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


def _make_source(tmp_dir, n=3, size=(60, 70)):
    tmp_dir.mkdir(parents=True, exist_ok=True)
    for slot in SLOT_ORDER:
        folder = tmp_dir / slot.name
        folder.mkdir(exist_ok=True)
        for i in range(n):
            rgba = np.full((size[1], size[0], 4), 255, dtype=np.uint8)
            v = 25 + 30 * i
            rgba[10 : size[1] - 10, 8 : size[0] - 8] = [v, v, v, 255]
            Image.fromarray(rgba).save(folder / f"Group {i:02d}.png")


def _clear_slot(src, name):
    folder = src / name
    for entry in folder.iterdir():
        if entry.is_dir():
            entry.rmdir()
        else:
            entry.unlink()
    return folder


def test_pick_components_respects_force_flags():
    src = Path("/tmp/force_flags_src")
    _make_source(src)
    rng = random.Random(7)
    picks = pick_components(src, rng, include_mustach=True, include_more=False)
    names = set(picks)
    assert "mustach" in names
    assert "more" not in names
    for slot in SLOT_ORDER:
        if slot.default_present == 1.0:
            assert slot.name in names, slot.name


def test_pick_components_choice_varies_by_seed():
    src = Path("/tmp/pick_varies_src")
    _make_source(src)
    a = pick_components(src, random.Random(1), include_mustach=True, include_more=True)
    b = pick_components(src, random.Random(2), include_mustach=True, include_more=True)
    assert set(a) == set(b)
    assert any(a[name] != b[name] for name in a), "the seed must drive which file is picked"


def test_compose_saves_png_and_metadata():
    src = Path("/tmp/compose_src")
    _make_source(src)
    out = Path("/tmp/compose_out.png")
    path, meta = compose(src, seed=3, include_mustach=True, include_more=True, out=out)
    assert path.exists()
    im = Image.open(path)
    assert im.size[0] > 0 and im.size[1] > 0
    assert not meta.get("blank", True)
    assert meta["seed"] == 3
    assert Path(meta["out"]) == out


def test_compose_deterministic_same_seed():
    src = Path("/tmp/compose_det_src")
    _make_source(src)
    a, _ = compose(src, seed=11, out=Path("/tmp/det_a.png"))
    b, _ = compose(src, seed=11, out=Path("/tmp/det_b.png"))
    assert hashlib.sha256(a.read_bytes()).digest() == hashlib.sha256(b.read_bytes()).digest()


def test_compose_differs_between_seeds():
    src = Path("/tmp/compose_diff_src")
    _make_source(src)
    a, _ = compose(src, seed=1, out=Path("/tmp/diff_a.png"))
    b, _ = compose(src, seed=2, out=Path("/tmp/diff_b.png"))
    assert a.read_bytes() != b.read_bytes()


def test_compose_tightens_blank_margins():
    src = Path("/tmp/compose_tighten_src")
    _make_source(src, size=(60, 200))  # tall, narrow — lots of horizontal dead space
    out = Path("/tmp/compose_tighten_out.png")
    _, meta = compose(src, seed=5, include_mustach=True, include_more=True, out=out)
    with Image.open(out) as im:
        width, height = im.size
    assert not meta.get("blank", True)
    assert width < 420, f"expected tightened width < 420, got {width}"


def test_compose_reports_blank_when_no_ink():
    src = Path("/tmp/compose_blank_src")
    src.mkdir(parents=True, exist_ok=True)
    out = Path("/tmp/compose_blank_out.png")
    _, meta = compose(src, seed=9, out=out)
    assert meta["blank"] is True, "a source dir with no components must report blank"


def test_compose_skips_corrupt_file():
    src = Path("/tmp/compose_corrupt_src")
    _make_source(src)
    folder = _clear_slot(src, "hair")
    (folder / "Group 00.png").write_bytes(b"not a real png")
    out = Path("/tmp/compose_corrupt_out.png")
    path, meta = compose(src, seed=10, include_mustach=True, include_more=True, out=out)
    assert meta["picks"]["hair"].endswith("Group 00.png"), "the corrupt file must actually be picked"
    assert path.exists() and not meta.get("blank", True)


def test_compose_ignores_non_png_group_entries():
    src = Path("/tmp/compose_nonpng_src")
    _make_source(src)
    folder = _clear_slot(src, "hair")
    (folder / "Group 00.png").write_bytes(b"not a real png")
    (folder / "Group !notes").mkdir(exist_ok=True)
    out = Path("/tmp/compose_nonpng_out.png")
    path, meta = compose(src, seed=9, include_mustach=True, include_more=True, out=out)
    assert path.exists() and not meta.get("blank", True)


def test_cli_deterministic_same_seed():
    src = Path("/tmp/cli_det_src")
    _make_source(src)

    def run(out: Path):
        return subprocess.run(
            [
                sys.executable,
                "-m",
                "ml.compose_face",
                str(src),
                "--seed",
                "77",
                "--out",
                str(out),
            ],
            capture_output=True,
            text=True,
            cwd=Path(__file__).resolve().parents[2],
        )

    out_a = Path("/tmp/cli_det_a.png")
    out_b = Path("/tmp/cli_det_b.png")
    out_a.unlink(missing_ok=True)
    out_b.unlink(missing_ok=True)
    a = run(out_a)
    b = run(out_b)
    assert a.returncode == 0, a.stderr
    assert b.returncode == 0, b.stderr
    assert hashlib.sha256(out_a.read_bytes()).digest() == hashlib.sha256(
        out_b.read_bytes()
    ).digest()


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"PASS {name}")
    print("ALL PASS")
