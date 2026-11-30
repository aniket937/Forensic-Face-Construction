"""Per-module registry: the eight face components this project trains on.

The dataset has eight class folders and nothing else. In particular there is no
``ear`` class, so no ear model can be trained from this data without new images.

Each module owns a JSON config under ``ml/configs/`` holding its canvas size,
augmentation policy and training hyper-parameters. The shared encoder
hyper-parameters live in ``ml/configs/shared.json``.

Keeping the per-module differences in data rather than in code means adding a
ninth module is "drop a folder in and add one JSON file", not "copy a training
script". The training entry point takes ``--module`` and is otherwise identical
for all eight.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

CONFIG_DIR = Path(__file__).parent / "configs"


@dataclass(frozen=True)
class ModuleSpec:
    """Everything module-specific about one component.

    Attributes
    ----------
    name:
        Class folder name, e.g. ``"nose"``.
    canvas:
        ``(height, width)`` the image is letterboxed into. Derived from the data
        by ``ml/derive_canvas.py`` as the geometric mean of the sketch and
        render content aspect ratios, so it fits both families.
    flip_ok:
        Whether a horizontal flip preserves the label. True for the symmetric
        components, False for ``more`` (accessories can be asymmetric, e.g. a
        single mark on one cheek) where a flip would fabricate a class change.
    rotate_deg:
        Half-range of random rotation, in degrees. Small: past a few degrees a
        nose stops being a nose.
    scale_jitter:
        Half-range of random scale as a fraction, e.g. 0.1 for +/-10%.
    description:
        Human-readable purpose, used in reports.
    """

    name: str
    canvas: tuple[int, int]
    flip_ok: bool
    rotate_deg: float
    scale_jitter: float
    description: str


# Ordered so reports read the same way everywhere. Order is also the order of
# the output heads in the shared-encoder model.
MODULE_ORDER: tuple[str, ...] = (
    "head",
    "hair",
    "eyes",
    "eyebrows",
    "nose",
    "lips",
    "mustach",
    "more",
)

_DEFAULTS: dict[str, dict] = {
    "head": dict(
        flip_ok=True,
        rotate_deg=6.0,
        scale_jitter=0.10,
        description="Head/face outline; the anchor geometry for placing every other module.",
    ),
    "hair": dict(
        flip_ok=True,
        rotate_deg=5.0,
        scale_jitter=0.12,
        description="Hair region covering the cranium; largest and most variable outline.",
    ),
    "eyes": dict(
        flip_ok=True,
        rotate_deg=4.0,
        scale_jitter=0.10,
        description="Eye region; pairs appear as one wide crop in the render family.",
    ),
    "eyebrows": dict(
        flip_ok=True,
        rotate_deg=4.0,
        scale_jitter=0.10,
        description="Eyebrow band; very wide and thin in the render family.",
    ),
    "nose": dict(
        flip_ok=True,
        rotate_deg=5.0,
        scale_jitter=0.12,
        description="Nose region; roughly square, moderately variable.",
    ),
    "lips": dict(
        flip_ok=True,
        rotate_deg=5.0,
        scale_jitter=0.10,
        description="Lip/mouth region; wide crop, strong horizontal aspect.",
    ),
    "mustach": dict(
        flip_ok=True,
        rotate_deg=5.0,
        scale_jitter=0.12,
        description="Facial hair above the lip; thin and wide.",
    ),
    "more": dict(
        # Asymmetric accessories: a flip is not label-preserving here.
        flip_ok=False,
        rotate_deg=4.0,
        scale_jitter=0.10,
        description="Accessories (glasses, marks, etc). Smallest class at 12 images.",
    ),
}


def _load(name: str) -> dict:
    path = CONFIG_DIR / f"{name}.json"
    if not path.exists():
        raise FileNotFoundError(
            f"no config for module {name!r} at {path}. "
            f"Run: python ml/derive_canvas.py"
        )
    return json.loads(path.read_text())


def spec(name: str) -> ModuleSpec:
    """Build the :class:`ModuleSpec` for one module from its JSON config."""
    if name not in MODULE_ORDER:
        raise KeyError(f"unknown module {name!r}; known: {', '.join(MODULE_ORDER)}")
    cfg = _load(name)
    base = _DEFAULTS[name]
    return ModuleSpec(
        name=name,
        canvas=(int(cfg["canvas_h"]), int(cfg["canvas_w"])),
        flip_ok=bool(cfg.get("flip_ok", base["flip_ok"])),
        rotate_deg=float(cfg.get("rotate_deg", base["rotate_deg"])),
        scale_jitter=float(cfg.get("scale_jitter", base["scale_jitter"])),
        description=str(cfg.get("description", base["description"])),
    )


def specs() -> dict[str, ModuleSpec]:
    """Every module spec, in :data:`MODULE_ORDER`."""
    return {name: spec(name) for name in MODULE_ORDER}


def shared_config() -> dict:
    """Encoder-level hyper-parameters, shared by all modules."""
    path = CONFIG_DIR / "shared.json"
    if not path.exists():
        raise FileNotFoundError(f"missing {path}")
    return json.loads(path.read_text())


def training_config(name: str) -> dict:
    """Optimisation hyper-parameters for one module's head."""
    return _load(name).get("training", {})


def label_index() -> dict[str, int]:
    """Module name -> head index in the shared-encoder output vector."""
    return {name: i for i, name in enumerate(MODULE_ORDER)}
