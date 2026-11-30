"""Train only the ``nose`` head.

Nose region; roughly square, moderately variable.

Shares one code path with every other module: this is a thin wrapper around
``ml/train.py --module nose``. The difference between eight per-module scripts
and eight copies of the trainer is the difference between one thing to fix and
eight.

    python ml/train_modules/nose.py                  # encoder + head
    python ml/train_modules/nose.py --freeze-encoder  # head only, ~129 params
    python ml/train_modules/nose.py --family sketch   # line art only

All extra flags are passed straight through to ``ml/train.py``.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from ml import registry, train


def main() -> None:
    if not any(a == "nose" for a in sys.argv):
        sys.argv[1:1] = ["--module", "nose"]
    if "--help" in sys.argv:
        print(f"Training script for the {registry.spec("nose").name!r} module.\n")
    train.main()


if __name__ == "__main__":
    main()
