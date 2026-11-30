#!/usr/bin/env python3
"""Generate a random face from dataset components and save to face_previews/."""
import random
import shutil
import os
from pathlib import Path
from ml.compose_face import compose

def generate():
    # Use system random for better randomness
    seed = random.SystemRandom().randint(1, 100000000)
    out_dir = Path("face_previews")
    out_dir.mkdir(exist_ok=True)
    out_path = out_dir / f"face_{seed}.png"
    try:
        p, m = compose("Face Sketch Elements", seed=seed, out=out_path)
        # Update UI prototype - only if successful
        if p.exists():
            shutil.copy(p, Path("public/prototype_anchor.png"))
            shutil.copy(p, Path("prototype_anchor.png"))
    except Exception as e:
        print(f"Error generating face: {e}")
    return str(out_path)

if __name__ == "__main__":
    print(generate())
