# Random Face Composition from Line-Art Components

Date: 2026-09-29
Status: Approved-by-user (design), pending implementation

## Objective

Generate a single composite face by picking one random line-art component
(`Group NN.png`) from each of the 8 component folders in
`Face Sketch Elements/`, and stacking them into a standard, anatomically
ordered face on a white canvas. This is deterministic image composition — it
reuses existing images and does **not** use a generative model.

## Scope

- New CLI: `python ml/compose_face.py`
- One random face per call, saved to disk, path printed.
- Line-art (`Group NN`) components only. `01-12` filled render files are never used.
- Optional flags: `--seed` (reproduce a specific face), `--out` (output path),
  `--include-mustach` / `--no-mustach` and `--include-more` / `--no-more`
  to force or disable those two bands (default: each present ~50% of the time).
- Witness-page display of the composed face after submit (see
  "Witness-page integration") — demo wiring only, no trait-matching.
- Reuses `ml/imaging.py` for ink extraction.
- Does NOT modify any source image, dataset split, or existing ML pipeline.

## Source data

- 8 component folders: `head`, `hair`, `eyes`, `eyebrows`, `nose`, `lips`,
  `mustach`, `more`.
- Line-art files per folder (measured 2026-09-29): eyebrows 12, eyes 12,
  hair 12, head 10, lips 12, more 6, mustach 12, nose 12.
- Counts are derived at runtime, never hardcoded.
- Line-art sketches are line drawings on a light/white background with ink
  coverage typically ~5-12%.
- Components are tightly cropped and centred (ink bbox fills 92-100% of the
  source image).

## Layout

Fixed-size white canvas, width 420px, stacked top to bottom, each component
resized to fit a fixed horizontal band (band heights shared in a layout table):

| order | component | band height share | present by default |
|---|---|---|---|
| 1 | hair | 22% | always |
| 2 | head | 30% | always |
| 3 | eyebrows | 6% | always |
| 4 | eyes | 10% | always |
| 5 | nose | 12% | always |
| 6 | lips | 8% | always |
| 7 | mustach | 5% | ~50% chance |
| 8 | more | 5% | ~50% chance |

Each part is horizontally centred on the canvas's vertical axis. Part is
resized to fit its band with aspect ratio preserved (letterbox inside the
band). Band numbers are initial; they will be tuned after generating the first
sample faces.

## How a run works (pipeline)

1. For each of the 8 folders, pick one `Group*.png` file at random.
2. For `mustach` and `more`, keep each only with configurable probability
   (default 0.5) — note all 8 are always picked initially; unused ones are
   simply not placed.
3. For each picked component:
   a. Convert to RGBA.
   b. Extract ink mask and light/tone channel (reuse `ml/imaging.py`: e.g.
      `ink_mask` + luminance), producing the "ink layer".
   c. Crop to ink bounding box with a small margin.
   d. Resize to fit the component's band, preserving aspect ratio.
   e. Paste onto the canvas centred in that band.
4. Auto-tighten: crop the final canvas to the bounding box of all paste ink,
   adding a small even margin, so the output has no dead space.
5. Save PNG to out path (default `artifacts/faces/face_YYYYmmdd_HHMMSS.png`);
   print the path.

## Components / modules

- `ml/layout.py`
  - Slot/layout table: order of components, band height fractions, default
    presence probabilities, canvas width.
  - A single editable place to tune layout.
- `ml/compose_face.py`
  - CLI (argparse): input source dir (default `Face Sketch Elements`),
    `--seed`, `--out`, `--include-mustach`/`--no-mustach`,
    `--include-more`/`--no-more` (default: random half the time), output dir.
  - Main flow: pick, ink-extract, resize, paste, auto-tighten, save.
  - Imports ink/imaging helpers from `ml/imaging.py`; layout from
    `ml/layout.py`.

## Error handling

- If a folder contains no `Group*.png`, skip that band and continue (a normal
  single missing band does not abort the run).
- If a randomly selected file is unreadable, retry once, then skip that band.
- If every band ends up empty (all components missing or unreadable), the run
  still produces a file, but reports a warning that the face is blank.
- `--seed` gives deterministic reproduction given the same source directory.

## Testing

- Unit tests for the layout table, ink extraction reuse, resize (aspect ratio
  preserved), auto-tighten bounding box.
- Manual visual verification: generate several faces with different seeds and
  check band order is top-to-bottom, no part overflows the canvas, mustach
  and 'more' variably present, output has no dead margins.
- Command to smoke test determinism: run twice with the same `--seed`, verify
  identical output file bytes.
- Witness page integration: after entering any traits and clicking "Generate
  face" in the dev server, the composed face appears in the viewport; existing
  tests (`scripts/generation.test.ts`) still pass.

## Known limitations

- Line-art components come from independent sketches with differing stroke
  weights/scale; resizing to fit bands can make adjacent parts look
  stylistically mismatched. Mitigated by cropping/rescaling but not
  eliminated.
- `more` is an ambiguous category with only 6 line-art files; low variety.
- This produces a composition of existing parts, not novel face geometry.

## Out of scope

- No generative/AI model for new parts.
- No use of the `01-12` filled render files.
- No trait-matching between the witness's 59 inputs and the composed face:
  the composed face is a random demo, independent of what was entered.

## Witness-page integration

The composed face is shown on the Witness Description page after the officer
enters traits and clicks submit.

- Page: `src/pages/dashboard/WitnessDescriptionPage.tsx`
- Currently the "Generate face" button (`DescriptionForm.tsx`) builds a 3D
  `GeneratedHead` from the 59 trait values in the right-hand
  `ReconstructionViewport`.
- Change: after submission, the randomly composed 2D face is displayed in that
  same viewport area, replacing (or shown alongside) the 3D head. The
  composition is independent of the entered traits.
- The frontend needs a way to get a composed face. Initial approach: expose a
  small endpoint or static asset path that `compose_face.py` produces, and
  fetch/display it in the viewport. Exact mechanism (generated PNG path served,
  or a tiny dev endpoint that runs the script) is decided in the implementation
  plan, defaulting to the simplest option that works in `npm run dev`.