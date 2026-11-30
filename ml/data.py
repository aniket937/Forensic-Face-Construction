"""Sample table, caching, augmentation and loaders.

The split produced by ``scripts/split_dataset.py`` is the source of truth for
which image belongs to which split, and it is group-aware: the 12 numeric
subjects (01-12) never straddle a split boundary. Reusing it here is deliberate
rather than convenient, because a per-image split would leak.

Batching
--------
Each module has its own canvas, so a batch cannot contain two modules: the
tensors would have different shapes. The loader is therefore built per module
and the trainer walks the modules in turn, accumulating gradients into the one
shared encoder. That is what makes the encoder "shared" without forcing every
module into a single square canvas.

Caching
-------
Canonicalisation is the slow part (decode, threshold, crop, two resizes) and its
output depends only on the file and the canvas size. Results are cached in
``ml/.cache`` keyed by path, mtime and canvas, so repeated training runs and the
five-fold cross-validation start almost instantly.
"""

from __future__ import annotations

import csv
import hashlib
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader, Dataset

from . import registry
from .imaging import Canonical, canonicalise

REPO = Path(__file__).resolve().parent.parent
CACHE_DIR = Path(__file__).resolve().parent / ".cache" / "canonical"
MANIFEST = REPO / "dataset" / "manifest.csv"

SPLITS = ("train", "valid", "test")


@dataclass(frozen=True)
class Sample:
    """One component image, resolved and ready to canonicalise."""

    path: Path
    module: str
    split: str
    group: str
    filename: str
    source: str
    label: int  # index into the 8-wide head vector

    @property
    def key(self) -> str:
        return f"{self.path}|{self.module}"


def _cache_path(sample: Sample) -> Path:
    stat = sample.path.stat()
    canvas = registry.spec(sample.module).canvas
    digest = hashlib.sha1(
        f"{sample.path}|{stat.st_mtime_ns}|{stat.st_size}|{canvas}".encode()
    ).hexdigest()
    return CACHE_DIR / digest[:2] / f"{digest}.npz"


def load_canonical(sample: Sample) -> Canonical:
    """Canonicalise a sample, using the on-disk cache when valid."""
    target = _cache_path(sample)
    if target.exists():
        with np.load(target) as z:
            return Canonical(
                ink=z["ink"],
                family=str(z["family"]),
                ink_fraction=float(z["ink_fraction"]),
                source_size=(int(z["w"]), int(z["h"])),
                content_box=(
                    tuple(int(v) for v in z["box"])  # type: ignore[arg-type]
                    if "box" in z
                    else None
                ),
            )
    result = canonicalise(sample.path, registry.spec(sample.module).canvas)
    target.parent.mkdir(parents=True, exist_ok=True)
    box = result.content_box
    np.savez_compressed(
        target,
        ink=result.ink,
        family=result.family,
        ink_fraction=result.ink_fraction,
        w=result.source_size[0],
        h=result.source_size[1],
        box=np.array(box if box is not None else [-1, -1, -1, -1], dtype=np.int32),
    )
    return result


def read_samples(
    splits: tuple[str, ...] = SPLITS,
    family: str = "both",
    modules: tuple[str, ...] = registry.MODULE_ORDER,
    skip_blank: bool = True,
) -> list[Sample]:
    """Build the sample table from the manifest.

    Parameters
    ----------
    splits:
        Which splits to include.
    family:
        ``"both"``, ``"sketch"`` (Group NN line art) or ``"render"`` (numeric
        crops). Family is decided from the image's alpha channel, not its name.
    modules:
        Restrict to these modules.
    skip_blank:
        Drop images with no detectable ink. A blank canvas would otherwise teach
        the model that "empty" is a valid component.

    Returns
    -------
    list[Sample]
    """
    if not MANIFEST.exists():
        raise FileNotFoundError(
            f"{MANIFEST} not found. Generate it first:\n"
            f"  python scripts/split_dataset.py --dataset 'Face Sketch Elements'"
        )
    index = registry.label_index()
    samples: list[Sample] = []
    with MANIFEST.open(newline="") as fh:
        for row in csv.DictReader(fh):
            if row["split"] not in splits or row["class"] not in index:
                continue
            path = REPO / "dataset" / row["split"] / row["class"] / row["file"]
            if not path.exists():
                raise FileNotFoundError(f"manifest references missing file: {path}")
            samples.append(
                Sample(
                    path=path,
                    module=row["class"],
                    split=row["split"],
                    group=row["group"],
                    filename=row["file"],
                    source=row["source"],
                    label=index[row["class"]],
                )
            )

    if family != "both":
        kept = []
        for s in samples:
            if load_canonical(s).family == family:
                kept.append(s)
        samples = kept

    if skip_blank:
        samples = [s for s in samples if load_canonical(s).content_box is not None]
    return samples


def count_by(sample_list: list[Sample]) -> dict[str, dict[str, int]]:
    """Cross-tab of module x split, for logging."""
    table: dict[str, dict[str, int]] = {}
    for s in sample_list:
        table.setdefault(s.module, {}).setdefault(s.split, 0)
        table[s.module][s.split] += 1
    return table


# --------------------------------------------------------------------------
# Augmentation
# --------------------------------------------------------------------------


def _affine(
    tensor: torch.Tensor, angle: float, scale: float, shear: float, tx: float, ty: float
) -> torch.Tensor:
    """Rotate/scale/shear/translate a (C, H, W) tensor.

    ``padding_mode="border"`` matters: the canvas is letterboxed with a 0 mask
    border and a 1.0 greyscale border, and border padding replicates those
    correct values. Zero padding would paint a black frame onto the greyscale
    channel on every augmented sample.
    """
    theta = torch.tensor(
        [
            [math.cos(angle) / scale, -math.sin(angle) / scale + shear, tx],
            [math.sin(angle) / scale, math.cos(angle) / scale, ty],
        ],
        dtype=torch.float32,
    ).unsqueeze(0)
    grid = torch.nn.functional.affine_grid(theta, tensor.unsqueeze(0).shape, align_corners=False)
    return torch.nn.functional.grid_sample(
        tensor.unsqueeze(0), grid, mode="bilinear", padding_mode="border", align_corners=False
    ).squeeze(0)


def _morph(tensor: torch.Tensor, dilate: int) -> torch.Tensor:
    """Dilate (d>0) or erode (d<0) the ink in both channels consistently.

    Greyscale is white-background, so min-pooling spreads dark and max-pooling
    shrinks it; that is exactly dilation and erosion of the stroke. Applying the
    same op to both channels keeps the stroke map and the tone consistent.
    """
    if dilate == 0:
        return tensor
    k = 3
    pad = 1
    x = tensor.unsqueeze(0)
    if dilate > 0:
        out = -torch.nn.functional.max_pool2d(-x, k, stride=1, padding=pad)
    else:
        out = torch.nn.functional.max_pool2d(x, k, stride=1, padding=pad)
    return out.squeeze(0)


class ComponentDataset(Dataset):
    """Canonical tensors for one module, with train-time augmentation.

    Augmentation is deliberately topology-preserving. A face component has a
    fixed topology, so aggressive photometric jitter and elastic warps would
    destroy the very structure being learned. What is varied instead is
    pose (small rotation), scale, stroke weight and completeness, which is the
    variation a real sketch-capture pipeline actually sees.
    """

    def __init__(
        self,
        samples: list[Sample],
        module: str,
        augment: bool,
        seed: int = 0,
        blank_p: float = 0.0,
    ) -> None:
        if not samples:
            raise ValueError(f"module {module!r} has no samples")
        self.samples = samples
        self.module = module
        self.spec = registry.spec(module)
        self.augment = augment
        self.rng = np.random.default_rng(seed)
        self.blank_p = blank_p
        self.n_heads = len(registry.MODULE_ORDER)

    def __len__(self) -> int:
        return len(self.samples)

    def _augment(self, ink: torch.Tensor) -> tuple[torch.Tensor, bool]:
        s = self.spec
        if self.rng.random() < 0.5 and s.flip_ok:
            ink = torch.flip(ink, dims=(2,))
        angle = math.radians(self.rng.uniform(-s.rotate_deg, s.rotate_deg))
        scale = 1.0 + self.rng.uniform(-s.scale_jitter, s.scale_jitter)
        shear = self.rng.uniform(-0.06, 0.06)
        tx = self.rng.uniform(-0.08, 0.08)
        ty = self.rng.uniform(-0.08, 0.08)
        ink = _affine(ink, angle, scale, shear, tx, ty)
        ink = _morph(ink, int(self.rng.choice([-1, 0, 0, 1])))
        if self.rng.random() < 0.3:
            noise = torch.randn(1, *ink.shape[1:]) * 0.04
            ink = torch.cat([ink[:1], (ink[1:2] + noise).clamp(0, 1)], dim=0)
        blanked = False
        if self.blank_p and self.rng.random() < self.blank_p:
            # Simulate a component the analyst left out: a blank canvas with a
            # negative label. Teaches the head that "nothing here" is a valid
            # answer, which is what a real sketch often contains.
            ink = torch.zeros_like(ink)
            ink[1] = 1.0
            blanked = True
        return ink.clamp(0, 1), blanked

    def __getitem__(self, index: int) -> tuple[torch.Tensor, torch.Tensor, int]:
        sample = self.samples[index]
        ink = torch.from_numpy(np.ascontiguousarray(load_canonical(sample).ink))
        blanked = False
        if self.augment:
            ink, blanked = self._augment(ink)
        target = torch.zeros(self.n_heads, dtype=torch.float32)
        if not blanked:
            # A blanked sample is a genuine negative for every head, so it must
            # not keep its module's positive label.
            target[sample.label] = 1.0
        return ink, target, sample.label


def build_loaders(
    splits: tuple[str, ...] = SPLITS,
    family: str = "both",
    batch_size: int = 16,
    seed: int = 0,
    num_workers: int = 0,
    blank_p: float = 0.0,
    modules: tuple[str, ...] = registry.MODULE_ORDER,
    augment: bool = True,
) -> dict[str, dict[str, DataLoader]]:
    """Build ``{module: {split: DataLoader}}``.

    ``num_workers`` defaults to 0 because canonicalisation is cached and the
    dataset is small; workers mostly add overhead here.

    ``augment=False`` disables the train-time transforms, which is useful as a
    diagnostic: if a model trains far better without augmentation, the transforms
    are destroying signal rather than regularising.
    """
    samples = read_samples(splits=splits, family=family, modules=modules)
    out: dict[str, dict[str, DataLoader]] = {}
    for module in modules:
        by_split: dict[str, list[Sample]] = {s: [] for s in splits}
        for sample in samples:
            if sample.module == module:
                by_split[sample.split].append(sample)
        loaders: dict[str, DataLoader] = {}
        for split, items in by_split.items():
            if not items:
                continue
            loaders[split] = DataLoader(
                ComponentDataset(
                    items,
                    module,
                    augment=(split == "train" and augment),
                    seed=seed,
                    blank_p=blank_p if split == "train" else 0.0,
                ),
                batch_size=batch_size,
                shuffle=(split == "train"),
                num_workers=num_workers,
                drop_last=False,
            )
        if loaders:
            out[module] = loaders
    return out


def onehot_targets(labels: list[int], n_heads: int) -> torch.Tensor:
    """Dense one-hot target matrix for metrics code that wants explicit labels."""
    y = torch.zeros(len(labels), n_heads, dtype=torch.float32)
    for i, label in enumerate(labels):
        y[i, label] = 1.0
    return y
