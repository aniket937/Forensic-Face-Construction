# Component models for the forensic face sketch project

Training pipeline for the eight face components in `Face Sketch Elements/`:
`head`, `hair`, `eyes`, `eyebrows`, `nose`, `lips`, `mustach`, `more`.

Read the results section before using the numbers. The headline result is that
the classical baseline beats the CNN by a wide margin, and the reason is a
property of the dataset, not a bug.

---

## Results

Same split, same metrics code, same folds. Test split is 28 images.

| model | test argmax | test macro AUROC | test macro F1 |
|---|---|---|---|
| HOG + RBF-SVM (1764-d, 2 hyper-parameters) | **1.000** | **1.000** | **0.968** |
| Shared-encoder CNN, width 8 (21k params) | 0.500 | 0.790 | 0.463 |
| Shared-encoder CNN, width 16 (82k params) | 0.357 | 0.721 | 0.475 |

The 3-fold CV score inside the SVM's own hyper-parameter search was 0.975, so
the 1.000 is not a lucky test split.

### What that actually means

**The task is nearly trivial, and the CNN is the wrong tool for it.** Every
image is a pre-cropped component that the dataset author already segmented on
class boundaries. There is no detection or recognition problem left — the
informative signal is largely the crop's geometry. A head crop is tall, a
mustache is a thin horizontal band, an eyebrow is very wide and flat. HOG
captures that directly with a strong inductive bias; a CNN has to learn it from
scratch out of 121 training images, and does not manage it.

Read 1.000 as "the crops are class-separable by shape", not as "this system
recognises faces at 100%". It would not transfer to a hand-drawn sketch whose
proportions differ from the source images.

**There is no ear model.** You asked for one. The dataset has no `ear` class and
no ear images, so nothing here can train one. Add `Face Sketch Elements/ear/`
with images, run `python ml/derive_canvas.py`, and an ear head appears
automatically — the registry, configs, loaders and metrics are all data-driven
for exactly this.

**This does not measure what the 41-attribute system needs.** The eight
component classes do not map onto trait attributes. Training here supports
component-presence detection and retrieval, not the trait-mapping in the app.

---

## The dataset is two different modalities

This is the most important thing to know about the data, and it drove most of
the design.

| family | files | ink coverage | stroke width | structure |
|---|---|---|---|---|
| `Group NN.png` | 88 | 9.9% | 5.5 px | sparse line art, opaque white, spans the canvas |
| `01.png`–`12.png` | 88 | 50.9% | 43 px | solid tonal crops with real alpha, tight |

A 43px "stroke" is a filled blob, not a stroke. The two halves are not
renderings of the same kind of thing. Consequences handled in the pipeline:

- **Content-bbox crop before resizing** (`ml/imaging.py`). The `Group` files span
  their full 200x200 canvas while the numeric files are tight crops. Without
  cropping, a model separates the families by canvas style instead of anatomy.
- **Family is a first-class axis.** Every script takes `--family
  {both,sketch,render}`, and evaluation always reports a per-family breakdown.
  Family is derived from each image's alpha channel, never from its filename.
- **Two input channels**: binary stroke map and white-composited greyscale. The
  stroke map is what a person drawing a face produces, and it is the only
  informative representation of the render half, whose tone is mostly a blob.
- **The split is family-aware.** This was a real defect. The original
  group-aware split put all 88 render images in train and zero in valid and
  test, because the 12 subject groups hold half the dataset and swamped the
  greedy fill balancing. The test set was 100% sketch. `scripts/split_dataset.py
  --family-aware` now allocates each family to the splits separately.

---

## Bugs found and fixed during development

Recorded because each one produced a plausible-looking but wrong result.

1. **`optimizer.step()` once per epoch.** 60 epochs gave 60 gradient steps.
   Adam never escaped the initial prior; training loss settled at 0.377, the
   exact constant-predictor loss for a 1-in-8 base rate. Fixed to one step per
   minibatch.

2. **Unweighted BCE on 1-in-8 positives.** Even with correct stepping, the
   steepest descent direction is "predict the base rate", so every score ended
   below 0.5 and any 0.5-threshold metric was stuck at zero. `pos_weight: "auto"`
   uses the per-head negative/positive ratio (capped at 12). Measured effect:
   validation macro-AUROC 0.517 → 0.739.

3. **BatchNorm with per-module batches.** Batches are single-module because
   each module has its own canvas, so BatchNorm normalised with one module's
   statistics in training and pooled cross-module running statistics at eval.
   Replaced with GroupNorm, which normalises per sample and has no running
   statistics.

4. **Early stopping on a fixed-threshold metric.** It could not move, for the
   same reason as (2). Now selects on macro-AUROC, which is threshold-free.
   Thresholds are tuned once at the end on validation, never on test.

5. **Family-blind split.** Described above.

6. **`_letterbox` assumed 3-channel input** and the ink mask is 2D. Crashed on
   the first image.

7. **`blank_p` kept the positive label** on blanked samples, which would have
   taught the heads that "empty" means "present".

8. **`tune_thresholds` iterated `None`** when called with the default grid.

---

## Layout

```
ml/
  registry.py       module registry, JSON config loading, head order
  imaging.py        decode, ink mask, content crop, aspect-preserving letterbox
  data.py           sample table, canonical cache, augmentation, per-module loaders
  models.py         shared encoder + 8 binary heads, checkpoint I/O
  metrics.py        per-head P/R/F1, macro AUROC/F1, threshold tuning, confusion
  train.py          joint training and single-head fine-tuning
  evaluate.py       checkpoint scoring, five-fold cross-validation
  predict.py        inference on new images
  baseline.py       HOG + RBF-SVM reference
  derive_canvas.py  regenerates configs from the data
  configs/          8 per-module JSON configs + shared.json
  train_modules/    8 thin per-module wrappers
  run_all.sh        full pipeline
  setup_env.sh      venv bootstrap (works without sudo on Debian)
```

Per-module differences live in `ml/configs/*.json` (canvas, flip policy,
augmentation ranges, hyper-parameters), not in code. Adding a ninth module means
adding a folder and one JSON file, not a ninth copy of the trainer.

### Why eight independent models was not the design

Split 176 images eight ways and each module gets ~22 training images, 15 in
train. Eight separate networks would each fit that from scratch and overfit
immediately. One encoder trained on everything feeds eight one-unit heads, so
the early filters learn stroke edges and curvature from the full dataset while
each head only learns its own decision. The measured gain from halving encoder
width, 82k → 21k parameters, was 0.721 → 0.790 test AUROC: at this scale the
binding constraint is capacity, not expressiveness.

### Why the heads are independent sigmoids, not a softmax

A sketch may legitimately contain no accessory. A softmax forces the eight
scores to sum to one and makes "nothing matches" unrepresentable. The cost is
that cross-head argmax is a poor readout (0.500 test argmax alongside 0.790
AUROC) because per-head weighting makes the scores incomparable. Use AUROC and
per-head F1, not argmax, for this model.

---

## Usage

```bash
ml/setup_env.sh                        # venv + CPU torch (no sudo needed)
ml/run_all.sh                          # split, configs, train, baseline, fine-tunes

python ml/derive_canvas.py             # regenerate configs after data changes
python ml/train.py                     # all eight heads, shared encoder
python ml/train.py --module nose       # one module
python ml/train_modules/nose.py        # same, via the per-module wrapper
python ml/train_modules/nose.py --freeze-encoder   # head only, ~129 params
python ml/evaluate.py --checkpoint artifacts/modules/model_joint_both.pt
python ml/evaluate.py --checkpoint artifacts/modules/model_joint_both.pt --cross-validate
python ml/predict.py "Face Sketch Elements/nose/Group 53.png" --show
python ml/baseline.py                  # HOG + SVM comparison
```

### Reading a per-module run

A head answers one question: "is this a nose?". It can only be answered against
negatives, so even when you train with `--module nose`, predictions are collected
over **every** module's images and only the nose head is scored. A nose-only
evaluation set would have no negatives at all, which makes AUROC undefined and
F1 a meaningless 1.000.

The consequence is that a per-module run reports a low `argmax accuracy` and that
is expected, not a bug: with one trained head, argmax always selects it, and only
1 image in 27 is a head. Read the per-head row, AUROC and F1 instead.

Environment lives outside the repo (`~/.venvs/forensic-ml`) because PyTorch's
tens of thousands of small files install very slowly on a Windows drive under
WSL. `setup_env.sh` handles the missing `ensurepip` case that Debian splits into
a separate package, so it needs no `sudo apt install`.

## Random face composition

`compose_face.py` builds one random line-art face from the component folders.

```bash
PYTHONPATH="$PWD" python ml/compose_face.py "Face Sketch Elements"            # random face
PYTHONPATH="$PWD" python ml/compose_face.py "Face Sketch Elements" --seed 42  # reproducible
PYTHONPATH="$PWD" python ml/compose_face.py "Face Sketch Elements" --seed 42 --no-mustach --no-more
```

The default output goes to `artifacts/faces/face_<timestamp>.png` and the path is
printed. `--out` overrides it. It never modifies, renames, or re-saves a source
image.

The same seed against the same source directory always produces byte-identical
output; changing the folder changes the face even with the same seed.

Unit tests (plain scripts, no pytest):

```bash
PYTHONPATH="$PWD" python ml/tests/test_layout.py
PYTHONPATH="$PWD" python ml/tests/test_compose.py
```

During `npm run dev`, `GET /api/compose-face` runs the script with a random
seed and streams the PNG back so the Witness Description page can show a fresh
composed face after each "Generate face" click. Point `ML_PYTHON` at the ML
venv python if it is not `$HOME/.venvs/forensic-ml/bin/python`.

## Honest limits

- **28 test images, 3-4 per module.** One flipped image moves a module's F1 by
  0.1+. Treat every number here as a smoke test. Use `--cross-validate` for five
  estimates and a spread, not one number.
- **The CNN loses to the baseline.** Use the SVM if you need working
  predictions today. Keep the CNN if you intend to grow the dataset; a
  fine-tuned pretrained backbone (MobileNetV3-small or ResNet18) is the obvious
  next step and needs a few hundred more images per class to pay off.
- **Aspect-ratio disagreement between families is large** for `eyebrows`
  (1.00 sketch vs 9.73 render). The canvas is a geometric-mean hedge, so neither
  family is optimally served. `aspect_sketch`, `aspect_render` and `aspect_geo`
  in each config record how bad the compromise is for that module.
- **`more` is under-determined** at 12 images, 2 in test. Its F1 is not
  measurable; the 0.000 in the CNN's test report reflects that, not a
  capability gap.
- **No ear, no traits, no detection.** See above.
