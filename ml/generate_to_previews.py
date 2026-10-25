#!/usr/bin/env python3
"""Generate a random face from dataset components and save to face_previews/."""
import random
import shutil
from pathlib import Path
from ml.compose_face import compose

def generate():
    seed = random.randint(1, 1000000)
    out_dir = Path("face_previews")
    out_dir.mkdir(exist_ok=True)
    out_path = out_dir / f"face_{seed}.png"
    p, m = compose("Face Sketch Elements", seed=seed, out=out_path)
    # Update UI prototype
    shutil.copy(p, Path("public/prototype_anchor.png"))
    shutil.copy(p, Path("prototype_anchor.png"))
    return str(p)

if __name__ == "__main__":
    print(generate())
