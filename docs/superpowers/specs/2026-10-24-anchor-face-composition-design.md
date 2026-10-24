# Anchor-Based Face Composition Design

Date: 2026-10-24  
Status: Approved (by user)  
Scope: Replace band-based stacking in `ml/compose_face.py` with head-anchor based layering for `GET /api/compose-face`

## Problem
Current composition boxes each component into its own horizontal band (scaled to band share) and centers it — destroying relative geometry. Features come from different template positions (eyes/lips centered in their own canvases), producing stacked strips instead of a face.

## Solution (Approach 1: Anchor to head outline)
- **Canvas**: 420×500 white background (keep output size consistent with current behavior).
- **Source**: Pick one Group file per slot from `Face Sketch Elements/` using same deterministic seed (`random.Random(seed)`).
- **Ink extraction**: Dark pixels (luma < 200, `rg.min(axis=2) < thresh`) extracted as transparent ink on white canvas (dark-on-white). Alpha ignored; all source PNGs are opaque white backgrounds.
- **Layering order (back-to-front)**: `hair` → `head` → `eyebrows` → `eyes` → `nose` → `mustach` → `lips` → `more`
- **Head anchoring**: Scale head to fixed face height (300px), compute face outline bbox from head ink at scaled size, get face vertical span and top position.
- **Feature placement (proportional to face)**:
  - hair: large behind head (th=420), centered
  - eyebrows: ~y = face_top + 0.30*face_h, width ~0.50*face_w
  - eyes: ~y = face_top + 0.40*face_h, width ~0.55*face_w
  - nose: ~y = face_top + 0.52*face_h, width ~0.26*face_w
  - mustach: ~y = face_top + 0.62*face_h, width ~0.45*face_w
  - lips: ~y = face_top + 0.72*face_h, width ~0.44*face_w
  - more: ~y = face_top + 0.75*face_h, width ~0.60*face_w
- **Compositing**: Alpha blend ink onto white canvas (portland-like blending of dark strokes).
- **Determinism**: Same seed + same source dir → byte-identical output. No source images modified.
- **API**: `GET /api/compose-face` unchanged contract (returns PNG). Still a random demo; card labeled "Demo. Not your trait values".

## Files to change
- `ml/compose_face.py`: Replace band-based composition with anchor-based composition. Keep CLI interface (`--seed`, `--out`, source dir arg) compatible.
- `ml/layout.py`: May be simplified or removed from critical path; if unused, leave as-is or update minimally.
- `ml/tests/test_compose.py`: Update/add tests as needed to reflect new behavior (must stay deterministic).
- `ml/tests/test_layout.py`: May need adjustment if layout.py API changes.
- `README.md`: Update description of composition if necessary.

## Acceptance
- Random faces look like coherent faces (features in right places, overlapping correctly).
- Deterministic: same seed produces identical output.
- All existing tests pass (`compose` 14/14, `layout` 6/6) or updated tests pass.
- Dev endpoint still works.
- Lint/build pass.
