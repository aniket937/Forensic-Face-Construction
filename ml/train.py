"""Trainer for the shared encoder and its eight component heads.

Two modes, one code path.

Joint (default)
    All eight modules are trained together. The encoder sees every image, so its
    early filters learn stroke edges, curvature and stroke weight from the whole
    dataset instead of from 22 images.

Per-module (``--module nose``)
    Only that module's batches are used, so the run isolates one component. With
    ``--freeze-encoder`` only the head's 129 parameters train, which is the cheap
    way to add a ninth component later or to re-tune a single module without
    disturbing the shared filters.

Both write the same checkpoint format, so a joint model and a per-module model
remain interchangeable and ``ml/evaluate.py`` cannot tell them apart.

Model selection
---------------
Early stopping watches validation macro-AUROC, which is threshold-free.

The first version of this trainer selected on validation macro-F1 at a fixed 0.5
threshold and could not learn past epoch 1. That is not a quirk of the model: with
eight mutually exclusive classes each head has a 1-in-8 positive rate, so a
correctly calibrated BCE model drives every score *below* 0.5, and a threshold
of 0.5 then predicts all-negative for every head and scores F1 = 0 forever. Any
fixed-threshold metric is the wrong thing to optimise here.

Thresholds are tuned once at the end on validation, for reporting only. Selecting
the epoch on a metric tuned on the same split would flatter the result, because
such a metric tends to improve as the model overfits that split.
"""

from __future__ import annotations

import argparse
import json
import random
import time

from pathlib import Path

import numpy as np
import torch
from torch import nn

from . import data, metrics, models, registry

OUT_DIR = Path(__file__).resolve().parent.parent / "artifacts"
MODULES_DIR = OUT_DIR / "modules"


def set_seed(seed: int) -> None:
    """Seed python, numpy and torch so a run is reproducible."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


@torch.no_grad()
def predict_loader(model: nn.Module, loader) -> tuple[np.ndarray, np.ndarray, list]:
    """Run one loader and return ``(probabilities, labels, sample metadata)``."""
    model.eval()
    probs: list[np.ndarray] = []
    labels: list[np.ndarray] = []
    meta: list = []
    for ink, _target, _label in loader:
        probs.append(metrics.sigmoid(model(ink).cpu().numpy()))
    for index in range(len(loader.dataset)):
        sample = loader.dataset.samples[index]
        labels.append(np.array([sample.label]))
        meta.append(sample)
    return np.concatenate(probs, 0), np.concatenate(labels, 0), meta


def _loader_for(loader, split: str):
    """Resolve a per-module entry to the DataLoader for ``split``.

    ``build_loaders`` returns ``{module: {split: DataLoader}}``, but callers
    that construct a single set of loaders by hand (the cross-validation folds
    in ``ml/evaluate.py``) pass a bare ``{module: DataLoader}``. Both shapes are
    accepted so the fold trainer and the main trainer share this collector.
    """
    if isinstance(loader, dict):
        return loader.get(split)
    return loader


def collect(
    model: nn.Module, loaders: dict, split: str, modules: tuple[str, ...]
) -> metrics.Predictions:
    """Gather predictions across several per-module loaders into one set."""
    prob_parts: list[np.ndarray] = []
    label_parts: list[np.ndarray] = []
    family_parts: list[np.ndarray] = []
    module_parts: list[np.ndarray] = []
    group_parts: list[np.ndarray] = []
    for module in modules:
        if module not in loaders:
            continue
        entry = _loader_for(loaders[module], split)
        if entry is None:
            continue
        probs, labels, meta = predict_loader(model, entry)
        prob_parts.append(probs)
        label_parts.append(labels)
        family_parts.append(np.array([data.load_canonical(s).family for s in meta]))
        module_parts.append(np.array([s.module for s in meta]))
        group_parts.append(np.array([s.group for s in meta]))
    if not prob_parts:
        raise ValueError(f"no data for split {split!r}")
    return metrics.Predictions(
        probs=np.concatenate(prob_parts),
        labels=np.concatenate(label_parts),
        families=np.concatenate(family_parts),
        modules=np.concatenate(module_parts),
        groups=np.concatenate(group_parts),
    )


def build_optimizer(
    model: models.ComponentHeads, cfg: dict, trainable_modules: tuple[str, ...]
) -> torch.optim.Optimizer:
    """AdamW with separate learning rates for encoder and heads.

    Heads get a higher rate because they are freshly initialised one-unit layers
    sitting on top of a pretrained-ish encoder, while the encoder is refining
    filters that already work.
    """
    groups: list[dict] = []
    if any(p.requires_grad for p in model.encoder.parameters()):
        groups.append(
            {
                "params": [p for p in model.encoder.parameters() if p.requires_grad],
                "lr": float(cfg["lr_encoder"]),
                "weight_decay": float(cfg["weight_decay"]),
            }
        )
    head_params: list[nn.Parameter] = []
    for name in trainable_modules:
        head_params.extend(model.head_parameters(registry.label_index()[name]))
    if head_params:
        groups.append(
            {
                "params": head_params,
                "lr": float(cfg["lr_head"]),
                "weight_decay": float(cfg["weight_decay"]) * 0.1,
            }
        )
    if not groups:
        raise ValueError("nothing to optimise: encoder frozen and no head selected")
    return torch.optim.AdamW(groups, betas=(0.9, 0.999))


def auto_pos_weight(samples, n_heads: int, cap: float = 12.0) -> torch.Tensor:
    """Per-head negative/positive ratio from the training split.

    This matters more than it looks. With eight mutually exclusive classes each
    head sees a 1-in-8 positive rate, so unweighted BCE's steepest descent
    direction is "predict the prior": training loss falls to ~0.38 (the
    constant-predictor loss for p=1/8) within two epochs and every score ends up
    below 0.5, leaving no signal at any threshold. Upweighting positives by the
    inverse base rate balances the gradient and forces the heads to actually
    separate.

    Capped because a module with very few images would otherwise get an extreme
    weight and simply saturate.
    """
    counts = [0] * n_heads
    for sample in samples:
        counts[sample.label] += 1
    weights = []
    for positive in counts:
        if positive == 0:
            weights.append(1.0)
        else:
            n_train = sum(counts)
            weights.append(min(cap, (n_train - positive) / positive))
    return torch.tensor(weights, dtype=torch.float32)


def make_loss(n_heads: int, cfg: dict, pos_weight: torch.Tensor | None = None) -> nn.Module:
    """BCE with optional positive weighting and label smoothing.

    Smoothing is applied by mixing the one-hot target toward a uniform
    distribution, which keeps a head from becoming over-confident on ~22
    examples. Note that smoothing and positive weighting pull in opposite
    directions; if only one is used, prefer the positive weighting.
    """
    if pos_weight is None:
        pos_weight = torch.full((n_heads,), float(cfg.get("pos_weight", 1.0)))
    base = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
    smooth = float(cfg.get("label_smoothing", 0.0))

    if smooth <= 0:
        return base

    class SmoothedBCE(nn.Module):
        def __init__(self) -> None:
            super().__init__()
            self.base = base
            self.smooth = smooth
            self.n = n_heads

        def forward(self, logits: torch.Tensor, target: torch.Tensor) -> torch.Tensor:
            uniform = torch.full_like(target, 1.0 / self.n)
            return self.base(logits, target * (1 - self.smooth) + uniform * self.smooth)

    return SmoothedBCE()


def train(args: argparse.Namespace) -> dict:
    """Run training and return the report dictionary."""
    set_seed(args.seed)
    torch.set_num_threads(args.threads)

    modules = tuple(args.module) if args.module else registry.MODULE_ORDER
    for name in modules:
        if name not in registry.MODULE_ORDER:
            raise SystemExit(f"unknown module {name!r}; known: {', '.join(registry.MODULE_ORDER)}")
    # Head columns for this run. Metrics restrict their macro averages to these
    # so a single-module run is not scored on the seven heads it never trained.
    active = tuple(registry.MODULE_ORDER.index(name) for name in modules)

    shared = dict(registry.shared_config())
    if args.width is not None or args.embed_dim is not None or args.dropout is not None:
        encoder = dict(shared.get("encoder", {}))
        if args.width is not None:
            encoder["width"] = args.width
        if args.embed_dim is not None:
            encoder["embed_dim"] = args.embed_dim
        if args.dropout is not None:
            encoder["dropout"] = args.dropout
        shared["encoder"] = encoder
    defaults = dict(shared.get("training", {}))
    for module in modules:
        defaults.update(registry.training_config(module))
    for key, value in (
        ("epochs", args.epochs),
        ("batch_size", args.batch_size),
        ("lr_encoder", args.lr_encoder),
        ("lr_head", args.lr_head),
        ("weight_decay", args.weight_decay),
        ("patience", args.patience),
        ("blank_p", args.blank_p),
        ("pos_weight", args.pos_weight),
        ("label_smoothing", args.label_smoothing),
    ):
        if value is not None:
            defaults[key] = value
    cfg = defaults

    model = models.build_model(shared)
    if args.freeze_encoder:
        model.freeze_encoder()
    if args.resume and Path(args.resume).exists():
        state = torch.load(args.resume, map_location="cpu", weights_only=False)
        model.load_state_dict(state.get("state_dict", state))
        print(f"resumed weights from {args.resume}")

    loaders = data.build_loaders(
        family=args.family,
        batch_size=int(cfg["batch_size"]),
        seed=args.seed,
        blank_p=float(cfg.get("blank_p", 0.0)),
        augment=not args.no_augment,
    )
    train_modules = tuple(m for m in modules if "train" in loaders.get(m, {}))
    if not train_modules:
        raise SystemExit("no training data for the selected modules")

    # A head answers "is this a <module>?", so it is only meaningful against the
    # negatives. Evaluating a single-module run on that module's own images
    # would leave the head with no negatives at all: AUROC becomes undefined and
    # F1 is trivially 1.0. So predictions are gathered over every module's
    # loader, and the active-head restriction does the actual scoring.
    eval_modules = tuple(
        m for m in registry.MODULE_ORDER if any(
            s in loaders.get(m, {}) for s in ("valid", "test")
        )
    )

    optimizer = build_optimizer(model, cfg, train_modules)
    n_params = sum(p.numel() for g in optimizer.param_groups for p in g["params"])

    train_samples = [s for m in train_modules for s in loaders[m]["train"].dataset.samples]
    requested = cfg.get("pos_weight", 1.0)
    if isinstance(requested, str) and requested == "auto":
        weights = auto_pos_weight(train_samples, len(registry.MODULE_ORDER))
    else:
        weights = torch.full((len(registry.MODULE_ORDER),), float(requested))
    loss_fn = make_loss(len(registry.MODULE_ORDER), cfg, weights)
    print(f"pos_weight: {requested}  ->  {[round(float(w), 2) for w in weights]}")
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
        optimizer, T_max=int(cfg["epochs"]), eta_min=float(cfg["lr_encoder"]) * 0.05
    )

    print(
        f"modules: {', '.join(train_modules)}   family: {args.family}\n"
        f"trainable parameters: {n_params:,}   "
        f"encoder: {'frozen' if args.freeze_encoder else 'trainable'}\n"
        f"epochs: {cfg['epochs']}   batch: {cfg['batch_size']}   seed: {args.seed}"
    )

    best = {"score": -1.0, "epoch": -1, "state": None, "stale": 0}
    history: list[dict] = []
    started = time.time()

    for epoch in range(1, int(cfg["epochs"]) + 1):
        model.train()
        total_loss, n_batches = 0.0, 0
        # One optimiser step per minibatch.
        #
        # The first version of this loop zeroed gradients once per epoch and
        # stepped once per epoch, which is a full-batch update: 60 epochs gave
        # 60 gradient steps. Adam needs far more than that before it escapes the
        # initial prior, so training converged on "predict the base rate" and
        # stopped, giving chance-level validation AUROC. A linear probe on the
        # same pixels reached 0.78 valid accuracy, so the features were fine and
        # the optimiser simply never ran.
        for module in train_modules:
            for ink, target, _ in loaders[module]["train"]:
                optimizer.zero_grad(set_to_none=True)
                loss = loss_fn(model(ink), target)
                loss.backward()
                torch.nn.utils.clip_grad_norm_(
                    [p for g in optimizer.param_groups for p in g["params"]], 1.0
                )
                optimizer.step()
                total_loss += float(loss.item())
                n_batches += 1
        scheduler.step()

        valid_pred = collect(model, loaders, "valid", eval_modules)
        fixed = np.full(len(registry.MODULE_ORDER), 0.5)
        valid_report = metrics.evaluate(valid_pred, fixed, split="valid", active=active)
        score = valid_report.macro_auroc
        history.append(
            {
                "epoch": epoch,
                "loss": total_loss / max(1, n_batches),
                "valid_macro_auroc": score,
                "valid_argmax": valid_report.argmax_accuracy,
                "valid_macro_f1": valid_report.macro_f1,
                "lr_encoder": scheduler.get_last_lr()[0],
            }
        )

        if score > best["score"]:
            best = {
                "score": score,
                "epoch": epoch,
                "state": {k: v.detach().clone() for k, v in model.state_dict().items()},
                "stale": 0,
            }
        else:
            best["stale"] += 1

        if epoch % max(1, int(cfg["epochs"]) // 15) == 0 or epoch == 1 or epoch == int(cfg["epochs"]):
            print(
                f"  epoch {epoch:>3}/{cfg['epochs']}  loss {history[-1]['loss']:.4f}  "
                f"valid AUROC {score:.3f}  argmax {valid_report.argmax_accuracy:.3f}  "
                f"best {best['score']:.3f}@{best['epoch']}"
            )
        if best["stale"] >= int(cfg["patience"]):
            print(f"  early stop: no improvement for {best['stale']} epochs")
            break

    if best["state"] is not None:
        model.load_state_dict(best["state"])

    valid_pred = collect(model, loaders, "valid", eval_modules)
    thresholds = metrics.tune_thresholds(
        valid_pred.probs, valid_pred.labels, active=active
    )
    valid_report = metrics.evaluate(
        valid_pred, thresholds, split="valid", active=active
    )

    reports: dict[str, dict] = {"valid": valid_report.to_dict()}
    printed = [valid_report]
    for split in ("test",):
        try:
            pred = collect(model, loaders, split, eval_modules)
        except ValueError:
            continue
        report = metrics.evaluate(pred, thresholds, split=split, active=active)
        reports[split] = report.to_dict()
        printed.append(report)

    stamp = "joint" if not args.module else "-".join(args.module)
    tag = f"{stamp}_{args.family}"
    out_path = Path(args.out or MODULES_DIR) / f"model_{tag}.pt"
    meta = {
        "modules_trained": list(train_modules),
        "family": args.family,
        "seed": args.seed,
        "epochs_run": len(history),
        "best_epoch": best["epoch"],
        "best_valid_macro_auroc": best["score"],
        "config": cfg,
        "n_parameters": model.n_parameters(),
        "trainable_parameters": n_params,
        "encoder_frozen": bool(args.freeze_encoder),
        "wall_seconds": round(time.time() - started, 1),
    }
    models.save_checkpoint(out_path, model, meta)

    metrics_path = out_path.with_suffix(".metrics.json")
    metrics_path.write_text(
        json.dumps({"meta": meta, "reports": reports, "history": history}, indent=2)
    )

    print()
    for report in printed:
        print(metrics.format_report(report, show_confusion=True))
    print(f"\ncheckpoint: {out_path}")
    print(f"metrics:    {metrics_path}")
    print(
        f"\nHonest read: n={reports['test']['n']} test images, "
        f"{reports['test']['n'] // len(registry.MODULE_ORDER)} per module on average. "
        "Treat these numbers as a smoke test, not a benchmark."
    )
    return {"meta": meta, "reports": reports}


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        description="Train the shared component encoder and its per-module heads.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument(
        "--module",
        action="append",
        choices=list(registry.MODULE_ORDER),
        help="Restrict training to these modules. Repeatable. Default: all eight.",
    )
    p.add_argument(
        "--family",
        choices=["both", "sketch", "render"],
        default="both",
        help="Restrict to one source family. 'sketch' is the Group NN line art, "
        "'render' the numeric crops. They are different modalities; see ml/README.md.",
    )
    p.add_argument("--epochs", type=int, default=None)
    p.add_argument("--batch-size", type=int, default=None)
    p.add_argument("--lr-encoder", type=float, default=None)
    p.add_argument("--lr-head", type=float, default=None)
    p.add_argument("--weight-decay", type=float, default=None)
    p.add_argument("--patience", type=int, default=None)
    p.add_argument(
        "--blank-p",
        type=float,
        default=None,
        help="Probability of replacing a training image with a blank canvas and a "
        "negative label. Teaches heads that 'no component' is a valid answer.",
    )
    p.add_argument(
        "--pos-weight",
        default=None,
        help="Positive-class weight for the BCE loss, or 'auto' for the per-head "
        "negative/positive ratio. 'auto' is strongly recommended: unweighted BCE "
        "converges on the base rate with 1-in-8 positives.",
    )
    p.add_argument(
        "--no-augment",
        action="store_true",
        help="Disable train-time augmentation. Diagnostic only.",
    )
    p.add_argument("--label-smoothing", type=float, default=None)
    p.add_argument(
        "--width",
        type=int,
        default=None,
        help="Encoder channel width. Lower it when the dataset is this small; the "
        "default 16 gives 82k parameters for 121 training images.",
    )
    p.add_argument("--embed-dim", type=int, default=None)
    p.add_argument("--dropout", type=float, default=None)
    p.add_argument("--seed", type=int, default=20260928)
    p.add_argument(
        "--freeze-encoder",
        action="store_true",
        help="Train only the selected heads. Requires --module.",
    )
    p.add_argument("--resume", default=None, help="Checkpoint to warm-start from.")
    p.add_argument("--out", default=None, help="Output directory. Default artifacts/modules.")
    p.add_argument("--threads", type=int, default=8)
    return p


def main() -> None:
    args = build_parser().parse_args()
    if args.freeze_encoder and not args.module:
        raise SystemExit("--freeze-encoder needs --module, otherwise no head is trainable")
    train(args)


if __name__ == "__main__":
    main()
