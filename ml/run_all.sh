#!/usr/bin/env bash
# Full reproducible pipeline: split, derive configs, train, evaluate, baseline.
#
# Each stage is a separate command, so a failure is easy to isolate and any
# stage can be re-run on its own.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
PY="${PY:-$HOME/.venvs/forensic-ml/bin/python}"
PYTHONPATH="$ROOT" "$PY" -u "$@"

step() { echo; echo "=============== $* ==============="; }

step "1/6  split dataset (group-aware and family-aware by default)"
"$PY" scripts/split_dataset.py --dataset "Face Sketch Elements" --force

step "2/6  derive per-module canvas configs from the data"
PYTHONPATH="$ROOT" "$PY" -m ml.derive_canvas

step "3/6  train all eight heads jointly (shared encoder)"
PYTHONPATH="$ROOT" "$PY" -m ml.train

step "4/6  classical HOG + SVM baseline for comparison"
PYTHONPATH="$ROOT" "$PY" -m ml.baseline

step "5/6  per-module fine-tunes (head only, encoder frozen)"
for m in head hair eyes eyebrows nose lips mustach more; do
  PYTHONPATH="$ROOT" "$PY" -m ml.train --module "$m" --freeze-encoder
done

step "6/6  evaluation summary"
PYTHONPATH="$ROOT" "$PY" -m ml.evaluate --checkpoint artifacts/modules/model_joint_both.pt

echo
echo "Artefacts in artifacts/ : checkpoints, per-run metrics, baseline results."
echo "Read ml/README.md for what the numbers do and do not support."
