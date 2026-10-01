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
