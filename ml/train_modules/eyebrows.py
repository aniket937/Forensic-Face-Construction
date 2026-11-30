"""Train only the ``eyebrows`` head.

Eyebrow band; very wide and thin in the render family.

Shares one code path with every other module: this is a thin wrapper around
``ml/train.py --module eyebrows``. The difference between eight per-module scripts
and eight copies of the trainer is the difference between one thing to fix and
eight.

    python ml/train_modules/eyebrows.py                  # encoder + head
    python ml/train_modules/eyebrows.py --freeze-encoder  # head only, ~129 params
    python ml/train_modules/eyebrows.py --family sketch   # line art only

All extra flags are passed straight through to ``ml/train.py``.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from ml import registry, train


def main() -> None:
    if not any(a == "eyebrows" for a in sys.argv):
        sys.argv[1:1] = ["--module", "eyebrows"]
    if "--help" in sys.argv:
        print(f"Training script for the {registry.spec("eyebrows").name!r} module.\n")
    train.main()


if __name__ == "__main__":
    main()
