#!/usr/bin/env bash
# Create the virtual environment this pipeline runs in.
#
# Kept outside the repository on purpose if the project lives on a Windows drive
# under WSL (/mnt/...): PyTorch ships tens of thousands of small files and
# installs very slowly on drvfs. Override with VENV=... to change the location.
set -euo pipefail

VENV="${VENV:-$HOME/.venvs/forensic-ml}"
PYTHON="${PYTHON:-python3}"

if [ ! -x "$VENV/bin/python" ]; then
  # Debian ships ensurepip separately, so fall back to a manual pip bootstrap
  # rather than requiring sudo apt install python3-venv.
  if ! "$PYTHON" -m venv "$VENV" 2>/dev/null; then
    echo "venv module unavailable; bootstrapping pip manually"
    "$PYTHON" -m venv --without-pip "$VENV"
    curl -fsSL https://bootstrap.pypa.io/get-pip.py -o /tmp/get-pip.py
    "$VENV/bin/python" /tmp/get-pip.py
  fi
fi

"$VENV/bin/python" -m pip install -q --upgrade pip wheel
"$VENV/bin/python" -m pip install -q torch --index-url https://download.pytorch.org/whl/cpu
"$VENV/bin/python" -m pip install -q -r "$(dirname "$0")/requirements.txt" || \
  "$VENV/bin/python" -m pip install -q numpy scikit-learn pillow

"$VENV/bin/python" - <<'PY'
import torch, numpy, sklearn, PIL
print(f"torch {torch.__version__} (cuda {torch.cuda.is_available()})")
print(f"numpy {numpy.__version__}  sklearn {sklearn.__version__}  pillow {PIL.__version__}")
PY
echo
echo "Environment ready. Run training with:"
echo "  $VENV/bin/python -m ml.train"
echo "Add ml/ to PYTHONPATH or run from the repository root."
