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
