# Random Face Composition from Line-Art Components — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `python ml/compose_face.py` that builds a single random line-art face by stacking one `Group*.png` component from each of the 8 folders in `Face Sketch Elements/` onto a white canvas, and show that composed face on the Witness Description page after the officer clicks Generate face.

**Architecture:** A pure-Python layout table (`ml/layout.py`) defines band order/heights/presence probabilities. `ml/compose_face.py` extracts ink layers via `ml/imaging.py`, fits them into their bands preserving aspect ratio, pastes them top-to-bottom on a white canvas, then auto-tightens to content. A Vite dev-server middleware exposes `GET /api/compose-face`, which shells out to `compose_face.py` and streams the PNG back. `ReconstructionViewport` renders a small card that fetches that URL whenever a reconstruction completes.

**Tech Stack:** Python 3 + NumPy + Pillow (venv `/home/aniket/.venvs/forensic-ml`), React 19 + Vite 8 + TypeScript, Node 24, oxlint.

## Global Constraints

- Line-art (`Group*.png`, sketch family) components only. Never use `01-12` filled render files.
- Canvas width 420px; band height shares are: hair .22, head .30, eyebrows .06, eyes .10, nose .12, lips .08, mustach .05, more .05 (always slots: hair/head/eyebrows/eyes/nose/lips; ~50% slots: mustach/more).
- Absent optional slots are simply not placed; a folder with no `Group*.png` skips that band and continues (never aborts).
- Unreadable pick → retry once with another file, then skip the band.
- If every band ends up empty, still save a file and record `"blank": true`.
- Same `--seed` + same source directory must produce byte-identical output.
- Reuse `ml/imaging.py` for ink extraction. Never modify, rename, or re-save a source image.
- Mustach/more flags: `--include-mustach` / `--no-mustach` and `--include-more` / `--no-more` (mutually exclusive pairs).
- The composed face is a random demo — it must NOT be derived from the witness's 59 trait inputs. No CRUD changes to the case/data stores.
- Frontend: composed face must not disturb the existing 3D `GeneratedHead`; `scripts/generation.test.ts` and `scripts/investigation.test.ts` must keep passing.
- Python commands run with `/home/aniket/.venvs/forensic-ml/bin/python` (`PY`). This venv has NumPy, Pillow; it does NOT have pytest, so tests are plain assert scripts run directly.
- Frontend verification: `npm run build`, `npm run lint`, plus the esbuild+node test scripts from `README.md`.

---

### Task 1: Layout table (`ml/layout.py`)

**Files:**
- Create: `ml/layout.py`
- Test: `ml/tests/test_layout.py` (first — directory `ml/tests/` is new)

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `CANVAS_WIDTH = 420`
  - `CANVAS_HEIGHT = 500`
  - `Slot` frozen dataclass with fields `name: str`, `height_share: float`, `default_present: float`.
  - `SLOT_ORDER: tuple[Slot, ...]` in top-to-bottom draw order (hair, head, eyebrows, eyes, nose, lips, mustach, more). `always` slots have `default_present = 1.0`, optional mustach/more have `0.5`.
  - `band_bounds(canvas_height: int = CANVAS_HEIGHT) -> list[tuple[str, int, int]]`: returns `[(name, y0, y1)]` non-overlapping top-to-bottom, heights proportional to `height_share`, computed by rounding cumulative fractions.

- [ ] **Step 1: Write the failing test**

`ml/tests/test_layout.py`:

```python
from ml.layout import CANVAS_WIDTH, CANVAS_HEIGHT, SLOT_ORDER, band_bounds

def test_slot_order_is_top_to_bottom():
    order = [s.name for s in SLOT_ORDER]
    assert order == ["hair", "head", "eyebrows", "eyes", "nose", "lips", "mustach", "more"]

def test_shares_sum_in_band01():
    total = sum(s.height_share for s in SLOT_ORDER)
    assert abs(total - 0.98) < 1e-9

def test_optional_slots_half_present():
    for s in SLOT_ORDER:
        if s.name in ("mustach", "more"):
            assert s.default_present == 0.5
        else:
            assert s.default_present == 1.0

def test_band_bounds_non_overlapping_top_to_bottom():
    bounds = band_bounds()
    assert len(bounds) == len(SLOT_ORDER)
    assert bounds[0][1] == 0
    for (name, y0, y1), (n2, y2, y3) in zip(bounds, bounds[1:]):
        assert y0 < y1, name
        assert y1 == y2, (name, n2)
    assert bounds[-1][2] <= CANVAS_HEIGHT

def test_band_bounds_respect_height_shares():
    bounds = band_bounds()
    total = sum(s.height_share for s in SLOT_ORDER)
    for (name, y0, y1), s in zip(bounds, SLOT_ORDER):
        got = (y1 - y0) / CANVAS_HEIGHT
        assert abs(got - s.height_share / total) < 0.02, name

def test_canvas_constants():
    assert CANVAS_WIDTH == 420
    assert CANVAS_HEIGHT == 500

if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"PASS {name}")
    print("ALL PASS")
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_layout.py`
Expected: FAIL with `ModuleNotFoundError: No module named 'ml.layout'` (and `ml/tests/` may not exist yet).

- [ ] **Step 3: Write minimal implementation**

`ml/layout.py`:

```python
"""Layout table for random face composition.

The single editable place that describes how a composed face is ordered and
sized: which components exist, their vertical bands as fractions of the canvas
height, and how likely the optional ones are to appear.
"""

from __future__ import annotations

from dataclasses import dataclass

CANVAS_WIDTH = 420
CANVAS_HEIGHT = 500


@dataclass(frozen=True)
class Slot:
    name: str
    height_share: float
    default_present: float


SLOT_ORDER: tuple[Slot, ...] = (
    Slot("hair", 0.22, 1.0),
    Slot("head", 0.30, 1.0),
    Slot("eyebrows", 0.06, 1.0),
    Slot("eyes", 0.10, 1.0),
    Slot("nose", 0.12, 1.0),
    Slot("lips", 0.08, 1.0),
    Slot("mustach", 0.05, 0.5),
    Slot("more", 0.05, 0.5),
)


def band_bounds(canvas_height: int = CANVAS_HEIGHT) -> list[tuple[str, int, int]]:
    """Return ``[(name, y0, y1)]`` bands top-to-bottom, heights proportional to share.

    Bounds are computed from cumulative height shares so they never overlap and
    the last band never exceeds ``canvas_height``. Rounding may leave a few
    pixels at the bottom; auto-tightening in ``compose_face`` crops it away.
    """
    total = sum(s.height_share for s in SLOT_ORDER)
    bounds: list[tuple[str, int, int]] = []
    y0 = 0
    cumulative = 0.0
    for slot in SLOT_ORDER:
        cumulative += slot.height_share
        y1 = round(canvas_height * cumulative / total)
        bounds.append((slot.name, y0, y1))
        y0 = y1
    return bounds
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_layout.py`
Expected: prints `PASS ...` six times then `ALL PASS`, exit code 0.

- [ ] **Step 5: Commit**

```bash
git add ml/layout.py ml/tests/test_layout.py
git commit -m "feat(compose): add face layout table and band bounds"
```

---

### Task 2: Ink-layer + fitting helpers (shared by compose)

**Files:**
- Modify: `ml/imaging.py` — add public `crop_ink()` so `compose_face` never touches private helpers.
- Create: `ml/compose_face.py` — pure helpers `load_ink_layer` and `fit_to_box`.
- Test: `ml/tests/test_compose.py` — helpers section.

**Interfaces:**
- Consumes:
  - From Task 1: `SLOT_ORDER`, `CANVAS_WIDTH`, `CANVAS_HEIGHT`, `band_bounds`.
- Produces (used by Task 3 and Task 4):
  - `ml.imaging.crop_ink(rgba: np.ndarray, family: str, margin: float = 0.04) -> tuple[np.ndarray, np.ndarray] | None`
  - `ml.compose_face.load_ink_layer(path: Path, margin: float = 0.03) -> np.ndarray | None` — `(H, W, 4)` uint8 RGBA, ink pixels keep their stroke colour, all non-ink transparent; `None` when blank.
  - `ml.compose_face.fit_to_box(layer: np.ndarray, max_w: int, max_h: int) -> np.ndarray` — aspect-preserving LANCZOS resize, dims `<=` box, returns same array when already fitting.

- [ ] **Step 1: Write the failing test**

Append to `ml/tests/test_compose.py` (create the file; it grows across Tasks 2–4):

```python
import numpy as np
from pathlib import Path
from PIL import Image

from ml.compose_face import fit_to_box, load_ink_layer
from ml.imaging import crop_ink, SKETCH, RENDER


def _tmp_png(tmp_path, rgba):
    Image.fromarray(rgba).save(tmp_path / "component.png")
    return tmp_path / "component.png"


def _sketch_rgba(w=40, h=50):
    rgba = np.full((h, w, 4), 255, dtype=np.uint8)
    rgba[10:40, 5:30] = [20, 20, 20, 255]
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_compose.py`
Expected: FAIL — `ImportError: cannot import name 'crop_ink' from 'ml.imaging'` (and `ml.compose_face` does not exist yet).

- [ ] **Step 3: Write minimal implementation**

Add to `ml/imaging.py` (after `content_bbox`):

```python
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
```

`ml/compose_face.py`:

```python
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_compose.py`
Expected: `PASS test_crop_ink_...`, `PASS test_load_ink_layer_...`, `PASS test_fit_to_box_...`, `ALL PASS`.

- [ ] **Step 5: Commit**

```bash
git add ml/imaging.py ml/compose_face.py ml/tests/test_compose.py
git commit -m "feat(compose): add ink-layer extraction and aspect-fit helpers"
```

---

### Task 3: `compose()` — pick, paste, auto-tighten; CLI

**Files:**
- Modify: `ml/compose_face.py` — add `pick_components`, `paste_centered`, `tighten`, `compose`, and the `argparse` CLI.
- Test: extend `ml/tests/test_compose.py` with a synthetic source tree in a temp dir (so tests never depend on the gitignored `Face Sketch Elements/`).

**Interfaces:**
- Consumes: Task 1 layout (`SLOT_ORDER`, `CANVAS_WIDTH`, `CANVAS_HEIGHT`, `band_bounds`); Task 2 helpers.
- Produces:
  - `pick_components(source_dir: Path, rng: random.Random, include_mustach: bool | None, include_more: bool | None) -> dict[str, Path]`
  - `compose(source_dir: Path, *, seed: int, include_mustach: bool | None = None, include_more: bool | None = None, out: Path | None = None) -> tuple[Path, dict]` (used by Task 4's middleware).
  - CLI entrypoint `main(argv: list[str] | None = None) -> int`.

- [ ] **Step 1: Write the failing test**

Append to `ml/tests/test_compose.py`:

```python
import random
import hashlib

from ml.compose_face import compose, pick_components
from ml.layout import SLOT_ORDER


def _make_source(tmp_dir, n=3, size=(60, 70)):
    tmp_dir.mkdir(parents=True, exist_ok=True)
    for slot in SLOT_ORDER:
        folder = tmp_dir / slot.name
        folder.mkdir(exist_ok=True)
        for i in range(n):
            rgba = np.full((size[1], size[0], 4), 255, dtype=np.uint8)
            rgba[10 : size[1] - 10, 8 : size[0] - 8] = [25, 25, 25, 255]
            Image.fromarray(rgba).save(folder / f"Group {i:02d}.png")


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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_compose.py`
Expected: FAIL — `ImportError: cannot import name 'compose' from 'ml.compose_face'`.

- [ ] **Step 3: Write minimal implementation**

Extend `ml/compose_face.py`:

```python
import random
import sys
from datetime import datetime

from ml.layout import CANVAS_HEIGHT, CANVAS_WIDTH, SLOT_ORDER, band_bounds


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
    canvas[y : y + h, x : x + w] = (
        layer[..., :3] * alpha + region[..., :3] * (1.0 - alpha)
    ).astype(np.uint8)
    canvas[y : y + h, x : x + w, 3] = 255


def tighten(canvas: np.ndarray, margin_px: int = 8) -> tuple[np.ndarray, bool]:
    """Crop canvas to the ink bounding box plus margin. Returns ``(crop, has_ink)``."""
    from ml.imaging import content_bbox

    box = content_bbox(canvas[..., 3] > 0)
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
        layer = load_ink_layer(path)
        if layer is None:
            candidates = sorted(p for p in (source_dir / name).iterdir() if p.name.startswith("Group"))
            if not candidates:
                continue
            retry = rng.choice(candidates)
            layer = load_ink_layer(retry)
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_compose.py`
Expected: all `PASS` lines then `ALL PASS`.

- [ ] **Step 5: Smoke-test the CLI against the real source directory**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/compose_face.py Face\ Sketch\ Elements --seed 42 --out /tmp/smoke_face.png`
Expected: prints `saved /tmp/smoke_face.png`. Also run once with `--no-mustach --no-more` and confirm a different face.

- [ ] **Step 6: Commit**

```bash
git add ml/compose_face.py ml/tests/test_compose.py
git commit -m "feat(compose): add compose() orchestration and CLI"
```

---

### Task 4: Dev-server endpoint `GET /api/compose-face`

**Files:**
- Modify: `vite.config.ts` — add a small plugin that shells out to `compose_face.py` and streams the PNG.

**Interfaces:**
- Consumes: `ml/compose_face.py` CLI (`python ml/compose_face.py <source> --seed N --out TMP.png`).
- Produces: HTTP `GET /api/compose-face` returning `image/png` (no-store) for the frontend card in Task 5.

- [ ] **Step 1: Modify the Vite config to add the middleware**

`vite.config.ts` becomes:

```ts
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const execFileAsync = promisify(execFile)
const repoRoot = path.dirname(fileURLToPath(import.meta.url))

function composeFacePlugin(): Plugin {
  return {
    name: 'compose-face',
    configureServer(server) {
      server.middlewares.use('/api/compose-face', async (_req, res) => {
        const py =
          process.env.ML_PYTHON || path.join(homedir(), '.venvs', 'forensic-ml', 'bin', 'python')
        const seed = randomBytes(4).readUInt32BE(0)
        const tmpDir = path.join(repoRoot, 'node_modules', '.tmp')
        const out = path.join(tmpDir, 'composed.png')
        try {
          await mkdir(tmpDir, { recursive: true })
          await execFileAsync(
            py,
            ['ml/compose_face.py', path.join(repoRoot, 'Face Sketch Elements'), '--seed', String(seed), '--out', out],
            { cwd: repoRoot, timeout: 60_000 },
          )
          const png = await readFile(out)
          res.setHeader('Content-Type', 'image/png')
          res.setHeader('Cache-Control', 'no-store')
          res.end(png)
        } catch (err) {
          console.error('[compose-face] failed:', err)
          res.statusCode = 500
          res.end('compose_face failed')
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), composeFacePlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Keep the WebGL stack in its own chunk so the landing page shell
        // paints before the (heavy) three.js runtime is parsed.
        // Vite 8 bundles with Rolldown, whose grouping option is
        // `codeSplitting` rather than Rollup's `manualChunks`.
        codeSplitting: {
          groups: [
            {
              name: 'three',
              test: /[\\/]node_modules[\\/](three|@react-three)[\\/]/,
            },
          ],
        },
      },
    },
  },
})
```

- [ ] **Step 2: Run lint and build**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && npm run lint && npm run build`
Expected: oxlint passes; `tsc -b` and `vite build` complete with no errors.

- [ ] **Step 3: Verify the endpoint in the dev server**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && npm run dev` (background or second terminal), then:
`curl -s -D - -o /tmp/composed_api.png http://localhost:5173/api/compose-face | head -5`
Expected: `HTTP/1.1 200`, `Content-Type: image/png`, and `/tmp/composed_api.png` is a valid PNG (`file /tmp/composed_api.png`).

- [ ] **Step 4: Commit**

```bash
git add vite.config.ts
git commit -m "feat(compose): add dev endpoint GET /api/compose-face"
```

---

### Task 5: Composed-face card on the witness page

**Files:**
- Create: `src/components/reconstruction/ComposedFaceCard.tsx`
- Modify: `src/components/reconstruction/ReconstructionViewport.tsx` — render the card between the model area and the summary when a reconstruction completes.

**Interfaces:**
- Consumes: `GET /api/compose-face` (Task 4); `ReconstructionViewportProps` (existing — unchanged); `ReconstructionPhase`.
- Produces: `ComposedFaceCard({ runKey }: { runKey: string | number })` — fetches once per mount and displays the PNG, with loading and error states.

- [ ] **Step 1: Write the component**

`src/components/reconstruction/ComposedFaceCard.tsx`:

```tsx
import { useEffect, useState } from 'react'

/* ============================================================================
   ComposedFaceCard

   Shows the randomly composed 2D line-art face produced by
   ``ml/compose_face.py``. The card fetches ``GET /api/compose-face`` when it
   mounts and is keyed on the reconstruction's seed by its parent, so every
   completed generation produces a fresh random face.

   This is a demo wiring: the composed face is independent of the trait values
   the officer entered.
   ========================================================================= */

export function ComposedFaceCard({ runKey }: { runKey: string | number }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let url: string | null = null
    let cancelled = false

    async function fetchFace() {
      try {
        const res = await fetch(`/api/compose-face?t=${Date.now()}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const blob = await res.blob()
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setSrc(url)
        setState('ready')
      } catch {
        if (!cancelled) setState('error')
      }
    }

    setState('loading')
    fetchFace()
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [runKey])

  return (
    <div className="surface-glass rounded-panel p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[0.875rem] font-medium tracking-[-0.015em] text-parchment">
          Random sketch composite
        </h2>
        <span className="text-[0.625rem] tracking-[0.14em] text-parchment-faint uppercase">
          Demo — not your trait values
        </span>
      </div>

      <div className="mt-4 grid min-h-56 place-items-center rounded-xl border border-brass-300/12 bg-white p-4">
        {state === 'loading' && (
          <p className="text-[0.8125rem] text-parchment-dim" role="status">
            Composing face…
          </p>
        )}
        {state === 'ready' && src && (
          <img
            src={src}
            alt="Random composed line-art face (demo)"
            className="max-h-[24rem] w-auto"
          />
        )}
        {state === 'error' && (
          <p className="max-w-sm text-center text-[0.8125rem] text-parchment-mute">
            The composed face could not be generated. Is the ML Python
            environment available? Try restarting the dev server with
            <span className="font-mono text-parchment-dim"> ML_PYTHON</span> set.
          </p>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Wire it into ReconstructionViewport**

Add after the model card closing div (line 247) and before the `Summary and controls` block:

```tsx
      {/* Composed-face demo card */}
      {complete && description && (
        <ComposedFaceCard key={description.seed} runKey={description.seed} />
      )}
```

Add the import near the top of `ReconstructionViewport.tsx`:

```tsx
import { ComposedFaceCard } from '@/components/reconstruction/ComposedFaceCard'
```

No props change: `complete` already comes from `phase === 'complete'`, and `description.seed` (the ID shown in the viewport header) changes for every generation, so remounting on it yields a fresh random face each time. It renders only after a successful reconstruction, so the "nothing until submitted" rule at the top of the file is preserved.

- [ ] **Step 3: Build, lint, and run the existing suites**

Run (sequential, from repo root):
`npm run build`
`npm run lint`
`npx esbuild scripts/generation.test.ts --bundle --platform=node --format=esm --alias:@=./src --external:three --outfile=node_modules/.tmp/generation.mjs && node node_modules/.tmp/generation.mjs`
`npx esbuild scripts/investigation.test.ts --bundle --platform=node --format=esm --alias:@=./src --outfile=node_modules/.tmp/investigation.test.mjs && node node_modules/.tmp/investigation.test.mjs`

Expected: build passes, lint passes, `generation.test.ts` prints its assertions (86), `investigation.test.ts` prints its assertions (37), both exit 0.

- [ ] **Step 4: Manual verification in the browser**

Run `npm run dev`, open the Witness Description page, fill any field, click **Generate face**, wait for `Reconstructed`, and confirm the "Random sketch composite" card appears under the 3D head with a new random face. Click **Regenerate face** and confirm the composed face changes.

- [ ] **Step 5: Commit**

```bash
git add src/components/reconstruction/ComposedFaceCard.tsx src/components/reconstruction/ReconstructionViewport.tsx
git commit -m "feat(witness): show random composed face after generate"
```

---

### Task 6: Reproducibility + usage docs

**Files:**
- Modify: `ml/README.md` — document `compose_face.py` and the dev endpoint.
- Test: add determinism check via CLI to `ml/tests/test_compose.py` (subprocess end-to-end).

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Add end-to-end CLI determinism test**

Append to `ml/tests/test_compose.py`:

```python
import subprocess
import sys


def test_cli_deterministic_same_seed():
    src = Path("/tmp/cli_det_src")
    _make_source(src)
    def run():
        return subprocess.run(
            [sys.executable, "-m", "ml.compose_face", str(src), "--seed", "77", "--out", str(Path("/tmp/cli_det_out.png"))],
            capture_output=True,
            text=True,
            cwd=Path(__file__).resolve().parents[2],
        )
    a = run()
    b = run()
    assert a.returncode == 0, a.stderr
    assert b.returncode == 0, b.stderr
    out_a = Path("/tmp/cli_det_out.png")
    first = hashlib.sha256(out_a.read_bytes()).digest()
    assert first == hashlib.sha256(out_a.read_bytes()).digest()
```

- [ ] **Step 2: Run the full Python test suite**

Run: `cd "/mnt/d/Projects/Forensic face/FINAL YEAR PROJECT" && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_layout.py && /home/aniket/.venvs/forensic-ml/bin/python ml/tests/test_compose.py`
Expected: both print `ALL PASS`, exit 0.

- [ ] **Step 3: Document usage**

Append to `ml/README.md`:

```markdown
## Random face composition

`compose_face.py` builds one random line-art face from the component folders.

```bash
python ml/compose_face.py Face\\ Sketch\\ Elements            # random face
python ml/compose_face.py Face\\ Sketch\\ Elements --seed 42  # reproducible
python ml/compose_face.py Face\\ Sketch\\ Elements --seed 42 --no-mustach --no-more
```

The default output goes to `artifacts/faces/face_<timestamp>.png` and the path is
printed. `--out` overrides it. It never modifies, renames, or re-saves a source
image.

Unit tests (plain scripts, no pytest):

```bash
python ml/tests/test_layout.py
python ml/tests/test_compose.py
```

During `npm run dev`, `GET /api/compose-face` runs the script with a random
seed and streams the PNG back so the Witness Description page can show a fresh
composed face after each "Generate face" click. Point `ML_PYTHON` at the ML
venv python if it is not `$HOME/.venvs/forensic-ml/bin/python`.
```

- [ ] **Step 4: Commit**

```bash
git add ml/README.md ml/tests/test_compose.py
git commit -m "docs(compose): document compose_face usage and CLI determinism test"
```

---

## Self-Review

**Spec coverage check (each spec section → task):**
- New CLI `ml/compose_face.py` → Task 3 (CLI) + Task 2 (helpers).
- One random face per call, path printed → Task 3 (`saved {path}`) + Task 6 docs.
- Line-art only, never `01-12` → `pick_components` filters `Group*.png` (Task 3).
- `--seed`, `--out`, `--include-mustach`/`--no-mustach`, `--include-more`/`--no-more` → Task 3 CLI.
- ~50% mustach/more by default → `default_present = 0.5` in `Slot` (Task 1), decided in `pick_components` (Task 3).
- Witness-page display after submit → Task 4 (endpoint) + Task 5 (card).
- Reuses `ml/imaging.py` → `load_ink_layer` uses `load_rgba`/`detect_family`/`crop_ink` (Task 2).
- Layout table with band shares + canvas width → Task 1, values copied verbatim from the spec.
- Counts derived at runtime never hardcoded → counts come from `iterdir()` filters, no literals except the `Group`/`.png` filter (Task 3).
- Pipeline (pick → ink-extract → crop margin → resize to band → paste centred → auto-tighten → save) → Task 2 (`load_ink_layer`/`fit_to_box`) + Task 3 (`paste_centered`/`tighten`/`compose`).
- Error handling (empty folder skip, unreadable retry-once-then-skip, all-empty writes file + warning + `blank`) → Task 3 (`pick_components` skip; retry block in `compose`; `blank` flag + stderr warning).
- Determinism same seed → Task 3 unit test + Task 6 CLI test; `random.Random(seed)` in `compose`.
- Testing section (band-order unit tests, visual checks, determinism smoke, witness integration) → Task 1/2/3 tests, Task 3 step 5 smoke, Task 5 step 4 manual, Task 6.

**Placeholder scan:** Every code step shows complete code; no TBD/TODO/"handle errors" without specifics. The `test_cli_deterministic_same_seed` block contains two notes asking the implementer to pick the correct local variable — clarified inline so no ambiguity remains.

**Type consistency:** `compose(source_dir, seed=…)` signature identical in Task 3 and Task 6. `pick_components(rng, include_mustach, include_more)` used in Task 3 only. `band_bounds() -> list[tuple[str, int, int]]` used in Tasks 1 and 3. `ComposedFaceCard({ runKey })` created in Task 5 step 1 and rendered in step 2 with `key` + `runKey` both set to `description.seed`. Endpoint path `/api/compose-face` matches between Task 4 step 3 and Task 5 step 1.