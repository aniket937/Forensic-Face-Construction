"""Evaluate a saved checkpoint, with optional five-fold cross-validation.

    python ml/evaluate.py --checkpoint artifacts/modules/model_joint_both.pt
    python ml/evaluate.py --checkpoint ... --cross-validate

Why cross-validation matters here
---------------------------------
The test split has 28 images, 3-4 per module. One image flipping from correct to
incorrect moves a module's F1 by 0.1 or more, so a single held-out number on
this data is close to meaningless on its own.

The five folds in ``dataset/folds/`` partition the images while keeping groups
intact, so every subject appears in exactly one fold. Averaging over five folds
gives five estimates instead of one and is the only way to say anything
defensible about variance here. It costs five training runs.

Thresholds are fitted on the fold's own validation data and applied to that
fold's test data, never the other way round.
"""

from __future__ import annotations

import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch

from . import data, metrics, models, registry, train as train_module

REPO = Path(__file__).resolve().parent.parent


def load_fold_assignments() -> dict[str, int]:
    """Map ``source`` path -> fold index, from ``dataset/folds/fold_*.csv``."""
    fold_dir = REPO / "dataset" / "folds"
    if not fold_dir.exists():
        raise FileNotFoundError(
            f"{fold_dir} not found. Generate the split first:\n"
            f"  python scripts/split_dataset.py --dataset 'Face Sketch Elements' --family-aware"
        )
    mapping: dict[str, int] = {}
    for path in sorted(fold_dir.glob("fold_*.csv")):
        index = int(path.stem.split("_")[-1])
        with path.open(newline="") as fh:
            for row in csv.DictReader(fh):
                mapping[row["source"]] = index
    return mapping


def score_checkpoint(checkpoint: Path, family: str, split: str = "test") -> dict:
    """Score one checkpoint on one split, with thresholds from validation."""
    model, meta = models.load_checkpoint(checkpoint)
    loaders = data.build_loaders(splits=("valid", split), family=family)
    trained = tuple(meta.get("modules_trained") or registry.MODULE_ORDER)
    active = tuple(
        registry.MODULE_ORDER.index(m) for m in trained if m in registry.MODULE_ORDER
    )
    # A head needs negatives to be scored at all, so predictions are gathered
    # over every module's loader even when only some heads were trained. The
    # active restriction decides which heads are actually reported.
    scored = tuple(m for m in registry.MODULE_ORDER if m in loaders)

    valid_pred = train_module.collect(model, loaders, "valid", scored)
    thresholds = metrics.tune_thresholds(
        valid_pred.probs, valid_pred.labels, active=active
    )
    report = metrics.evaluate(
        train_module.collect(model, loaders, split, scored),
        thresholds,
        split=split,
        active=active,
    )
    return {"meta": meta, "thresholds": thresholds, "report": report}


def cross_validate(checkpoint_family: str, family: str, args: argparse.Namespace) -> dict:
    """Retrain on each fold's complement and score the held-out fold."""
    fold_of = load_fold_assignments()
    samples = data.read_samples(splits=("train", "valid", "test"), family=family)
    n_folds = args.folds or (max(fold_of.values()) + 1)
    per_fold: list[dict] = []

    for fold in range(1, n_folds + 1):
        held = {src for src, index in fold_of.items() if index == fold}
        train_list = [s for s in samples if s.source not in held]
        heldout = [s for s in samples if s.source in held]
        if not heldout:
            continue
        print(f"\n=== fold {fold}/{n_folds}: train {len(train_list)}  held out {len(heldout)} ===")

        # Carve a validation slice out of the fold's training data so thresholds
        # still come from data the model did not fit.
        rng = np.random.default_rng(args.seed)
        groups = sorted({s.group for s in train_list})
        rng.shuffle(groups)
        cut = max(1, int(round(0.2 * len(groups))))
        val_groups = set(groups[:cut])
        fit_list = [s for s in train_list if s.group not in val_groups]
        val_list = [s for s in train_list if s.group in val_groups]

        args_ns = argparse.Namespace(**vars(args))
        args_ns.folds = None
        trained = _train_on(args, fit_list, val_list)
        model = trained["model"]
        thresholds = trained["thresholds"]

        pred = _predict_samples(model, heldout)
        report = metrics.evaluate(pred, thresholds, split=f"fold-{fold}")
        print(metrics.format_report(report))
        per_fold.append(
            {
                "fold": fold,
                "n": report.n,
                "macro_auroc": report.macro_auroc,
                "macro_f1": report.macro_f1,
                "argmax_accuracy": report.argmax_accuracy,
            }
        )

    summary = {
        "n_folds": len(per_fold),
        "mean": {
            key: float(np.nanmean([f[key] for f in per_fold]))
            for key in ("macro_auroc", "macro_f1", "argmax_accuracy")
        },
        "std": {
            key: float(np.nanstd([f[key] for f in per_fold]))
            for key in ("macro_auroc", "macro_f1", "argmax_accuracy")
        },
        "folds": per_fold,
    }
    print("\n=== cross-validation summary ===")
    for key in ("macro_auroc", "macro_f1", "argmax_accuracy"):
        print(f"  {key:<16} {summary['mean'][key]:.3f} +/- {summary['std'][key]:.3f}")
    return summary


def _train_on(args: argparse.Namespace, fit_list, val_list):
    """Train a model on explicit sample lists and return it with thresholds."""
    from torch.utils.data import DataLoader

    shared = registry.shared_config()
    training = dict(shared.get("training", {}))
    if args.epochs is not None:
        training["epochs"] = args.epochs
    model = models.build_model(shared)

    def loader(items, augment):
        by_module: dict[str, list] = defaultdict(list)
        for sample in items:
            by_module[sample.module].append(sample)
        return {
            module: DataLoader(
                data.ComponentDataset(items, module, augment=augment, seed=args.seed),
                batch_size=int(training["batch_size"]),
                shuffle=augment,
            )
            for module, items in by_module.items()
        }

    fit_loaders = loader(fit_list, True)
    val_loaders = loader(val_list, False)
    modules = tuple(fit_loaders)

    optimizer = train_module.build_optimizer(model, training, modules)
    counts = [0] * len(registry.MODULE_ORDER)
    for sample in fit_list:
        counts[sample.label] += 1
    weights = torch.tensor(
        [min(12.0, (len(fit_list) - c) / c) if c else 1.0 for c in counts],
        dtype=torch.float32,
    )
    loss_fn = train_module.make_loss(len(registry.MODULE_ORDER), training, weights)

    best = (-1.0, None)
    for _ in range(int(training["epochs"])):
        model.train()
        for module in modules:
            for ink, target, _ in fit_loaders[module]:
                optimizer.zero_grad(set_to_none=True)
                loss_fn(model(ink), target).backward()
                torch.nn.utils.clip_grad_norm_(
                    [p for g in optimizer.param_groups for p in g["params"]], 1.0
                )
                optimizer.step()
        pred = train_module.collect(model, val_loaders, "train", modules)
        score = metrics.macro_auroc(pred.probs, pred.labels)
        if score > best[0]:
            best = (score, {k: v.detach().clone() for k, v in model.state_dict().items()})
    if best[1] is not None:
        model.load_state_dict(best[1])

    val_pred = train_module.collect(model, val_loaders, "train", modules)
    thresholds = metrics.tune_thresholds(val_pred.probs, val_pred.labels)
    return {"model": model, "thresholds": thresholds}


@torch.no_grad()
def _predict_samples(model, samples) -> metrics.Predictions:
    """Run the model over an explicit list of samples, grouped by module."""
    by_module: dict[str, list] = defaultdict(list)
    for sample in samples:
        by_module[sample.module].append(sample)
    probs, labels, families, module_names, groups = [], [], [], [], []
    for module, items in by_module.items():
        canvas = registry.spec(module).canvas
        batch = torch.from_numpy(
            np.stack([data.load_canonical(s).ink for s in items])
        )
        model.eval()
        probs.append(metrics.sigmoid(model(batch).numpy()))
        labels.extend(s.label for s in items)
        families.extend(data.load_canonical(s).family for s in items)
        module_names.extend(s.module for s in items)
        groups.extend(s.group for s in items)
    return metrics.Predictions(
        probs=np.concatenate(probs),
        labels=np.array(labels),
        families=np.array(families),
        modules=np.array(module_names),
        groups=np.array(groups),
    )


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0] if __doc__ else None)
    p.add_argument("--checkpoint", required=False, default=None)
    p.add_argument("--family", choices=["both", "sketch", "render"], default="both")
    p.add_argument("--split", default="test")
    p.add_argument("--cross-validate", action="store_true")
    p.add_argument("--folds", type=int, default=None)
    p.add_argument("--epochs", type=int, default=None)
    p.add_argument("--seed", type=int, default=20260928)
    p.add_argument("--no-augment", action="store_true")
    p.add_argument("--out", default=None)
    return p


def main() -> None:
    args = build_parser().parse_args()
    out = Path(args.out or (REPO / "artifacts"))
    out.mkdir(parents=True, exist_ok=True)

    if args.cross_validate:
        summary = cross_validate("cv", args.family, args)
        (out / f"crossval_{args.family}.json").write_text(json.dumps(summary, indent=2))
        print(f"\nwrote {out / f'crossval_{args.family}.json'}")
        return

    if not args.checkpoint:
        raise SystemExit("pass --checkpoint or --cross-validate")
    result = score_checkpoint(Path(args.checkpoint), args.family, args.split)
    print(metrics.format_report(result["report"], show_confusion=True))
    path = out / f"eval_{Path(args.checkpoint).stem}_{args.family}_{args.split}.json"
    path.write_text(json.dumps(result["report"].to_dict(), indent=2))
    print(f"\nwrote {path}")


if __name__ == "__main__":
    main()
