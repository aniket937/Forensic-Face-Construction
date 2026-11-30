"""Metrics for the eight independent binary heads.

Each head is scored on its own terms: the positives are that module's images and
the negatives are everything else. That is the question a caller actually asks
("is this a nose?") and it is not the same as 8-way accuracy, which is reported
separately as a sanity check.

Two numbers matter most and they will disagree:

``argmax_accuracy``
    Treat the eight sigmoid scores as a forced choice. Always available, but it
    hides the case where every score is low, which is a legitimate answer for a
    sketch containing none of the components.

``macro_f1``
    Mean F1 over the heads that have at least one positive in the evaluation
    set. With ~22 images per module this is noisy; a single flipped image moves
    a head's F1 by several points. Always read it with the per-head counts and
    the per-family split, not as a headline.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field

import numpy as np

from . import registry


def _active(active: Sequence[int] | None) -> tuple[int, ...]:
    """Normalise a head subset to column indices.

    ``None`` means "every head", which is the joint-training case. A run that
    trained a subset passes those columns so the untrained heads are excluded
    from macro averages instead of dragging them to zero.
    """
    if active is None:
        return tuple(range(len(registry.MODULE_ORDER)))
    return tuple(active)


@dataclass
class Predictions:
    """Flattened model output for one evaluation pass.

    Attributes
    ----------
    probs:
        ``(N, n_modules)`` sigmoid scores.
    labels:
        ``(N,)`` true module index per sample.
    families:
        ``(N,)`` ``"sketch"`` or ``"render"`` per sample.
    modules:
        ``(N,)`` module name per sample, for reporting.
    groups:
        ``(N,)`` group id, so per-group results stay honest.
    """

    probs: np.ndarray
    labels: np.ndarray
    families: np.ndarray
    modules: np.ndarray
    groups: np.ndarray
    names: tuple[str, ...] = registry.MODULE_ORDER

    def __len__(self) -> int:
        return len(self.labels)

    def subset(self, mask: np.ndarray) -> "Predictions":
        return Predictions(
            self.probs[mask],
            self.labels[mask],
            self.families[mask],
            self.modules[mask],
            self.groups[mask],
            self.names,
        )


def sigmoid(x: np.ndarray) -> np.ndarray:
    """Numerically stable logistic."""
    out = np.empty_like(x, dtype=np.float64)
    pos = x >= 0
    out[pos] = 1.0 / (1.0 + np.exp(-x[pos]))
    ex = np.exp(x[~pos])
    out[~pos] = ex / (1.0 + ex)
    return out


def _prf(tp: float, fp: float, fn: float) -> tuple[float, float, float]:
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
    return precision, recall, f1


def head_scores(
    probs: np.ndarray,
    labels: np.ndarray,
    thresholds: np.ndarray,
    active: Sequence[int] | None = None,
) -> dict[str, dict[str, float]]:
    """Per-head accuracy/precision/recall/F1 at the given thresholds.

    ``active`` restricts scoring to a subset of head columns, so a run that
    trained only ``--module nose`` is not silently judged on the seven heads
    that were never trained.
    """
    out: dict[str, dict[str, float]] = {}
    for j in _active(active):
        name = registry.MODULE_ORDER[j]
        truth = (labels == j).astype(np.float64)
        pred = (probs[:, j] >= thresholds[j]).astype(np.float64)
        tp = float((pred * truth).sum())
        fp = float((pred * (1 - truth)).sum())
        fn = float(((1 - pred) * truth).sum())
        tn = float(((1 - pred) * (1 - truth)).sum())
        precision, recall, f1 = _prf(tp, fp, fn)
        out[name] = {
            "n_pos": int(truth.sum()),
            "accuracy": (tp + tn) / len(truth) if len(truth) else 0.0,
            "precision": precision,
            "recall": recall,
            "f1": f1,
            "tp": tp,
            "fp": fp,
            "fn": fn,
        }
    return out


def tune_thresholds(
    probs: np.ndarray,
    labels: np.ndarray,
    grid: np.ndarray | None = None,
    active: Sequence[int] | None = None,
) -> np.ndarray:
    """Pick a per-head F1-maximising threshold from validation data.

    0.5 is a poor default here: BCE pushes scores toward the extremes, so a head
    can sit well below 0.5 while still ranking its positives above its
    negatives. Tuning is done on the validation split only, never on test.
    """
    candidates = (
        np.linspace(0.05, 0.95, 19) if grid is None else np.asarray(grid, dtype=np.float64)
    )
    thresholds = np.full(len(registry.MODULE_ORDER), 0.5, dtype=np.float64)
    for j in _active(active):
        truth = (labels == j).astype(np.float64)
        if truth.sum() == 0:
            continue
        best_f1, best_t = -1.0, 0.5
        for t in candidates:
            pred = (probs[:, j] >= t).astype(np.float64)
            tp = float((pred * truth).sum())
            fp = float((pred * (1 - truth)).sum())
            fn = float(((1 - pred) * truth).sum())
            _, _, f1 = _prf(tp, fp, fn)
            if f1 > best_f1:
                best_f1, best_t = f1, float(t)
        thresholds[j] = best_t
    return thresholds


def argmax_accuracy(
    probs: np.ndarray, labels: np.ndarray, active: Sequence[int] | None = None
) -> float:
    """Top-1 accuracy when the trained scores are forced to compete.

    Only the active columns take part, so a single-module run is not charged
    for the untrained heads scoring low.
    """
    if len(labels) == 0:
        return float("nan")
    idx = list(_active(active))
    return float((probs[:, idx].argmax(axis=1) == labels).mean())


def macro_f1(scores: dict[str, dict[str, float]]) -> float:
    """Mean F1 across heads that actually have positives in this split."""
    values = [s["f1"] for s in scores.values() if s["n_pos"] > 0]
    return float(np.mean(values)) if values else float("nan")


def macro_precision(scores: dict[str, dict[str, float]]) -> float:
    values = [s["precision"] for s in scores.values() if s["n_pos"] > 0]
    return float(np.mean(values)) if values else float("nan")


def macro_recall(scores: dict[str, dict[str, float]]) -> float:
    values = [s["recall"] for s in scores.values() if s["n_pos"] > 0]
    return float(np.mean(values)) if values else float("nan")


def confusion(
    probs: np.ndarray, labels: np.ndarray, active: Sequence[int] | None = None
) -> np.ndarray:
    """``(n_active, n_active)`` counts of true row vs argmax-predicted column."""
    idx = list(_active(active))
    matrix = np.zeros((len(idx), len(idx)), dtype=np.int64)
    if len(labels) == 0:
        return matrix
    remap = {j: i for i, j in enumerate(idx)}
    guess = probs[:, idx].argmax(axis=1)
    for t, p in zip(labels, guess):
        if t in remap:
            matrix[remap[t], p] += 1
    return matrix


def auc(truth: np.ndarray, score: np.ndarray) -> float:
    """Rank-based AUROC, ties counted as half.

    Implemented here rather than imported so the metric definitions stay in one
    file shared by the CNN and the SVM baseline. With ~22 images per class a
    single flipped image moves AUROC noticeably, so treat differences under
    about 0.05 as noise.
    """
    positives = truth.astype(bool)
    n_pos, n_neg = int(positives.sum()), int((~positives).sum())
    if n_pos == 0 or n_neg == 0:
        return float("nan")
    order = np.argsort(score, kind="mergesort")
    ranks = np.empty(len(score), dtype=np.float64)
    ranks[order] = np.arange(1, len(score) + 1, dtype=np.float64)
    # Average ranks within tied score groups so ties contribute half a point.
    sorted_scores = score[order]
    start = 0
    for i in range(1, len(sorted_scores) + 1):
        if i == len(sorted_scores) or sorted_scores[i] != sorted_scores[start]:
            if i - start > 1:
                ranks[order[start:i]] = ranks[order[start:i]].mean()
            start = i
    return float(
        (ranks[positives].sum() - n_pos * (n_pos + 1) / 2.0) / (n_pos * n_neg)
    )


def macro_auroc(
    probs: np.ndarray, labels: np.ndarray, active: Sequence[int] | None = None
) -> float:
    """Mean AUROC across active heads that have both classes present.

    ``active`` limits the average to the heads that were actually trained. This
    matters for single-module runs: the one real head is all-positive and the
    seven untrained heads are all-negative, so scoring all eight would skip
    every column and return ``nan`` for the whole model-selection signal.
    """
    values = []
    for j in _active(active):
        truth = (labels == j).astype(np.float64)
        if truth.sum() == 0 or truth.sum() == len(truth):
            continue
        value = auc(truth, probs[:, j])
        if not np.isnan(value):
            values.append(value)
    return float(np.mean(values)) if values else float("nan")


@dataclass
class Report:
    """One evaluation pass, with the per-family breakdown attached."""

    split: str
    n: int
    argmax_accuracy: float
    macro_auroc: float
    macro_f1: float
    macro_precision: float
    macro_recall: float
    thresholds: np.ndarray
    heads: dict[str, dict[str, float]]
    confusion: np.ndarray
    per_family: dict[str, dict[str, float]] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "split": self.split,
            "n": self.n,
            "argmax_accuracy": self.argmax_accuracy,
            "macro_auroc": self.macro_auroc,
            "macro_f1": self.macro_f1,
            "macro_precision": self.macro_precision,
            "macro_recall": self.macro_recall,
            "thresholds": {
                name: float(self.thresholds[registry.MODULE_ORDER.index(name)])
                for name in self.heads
            },
            "heads": self.heads,
            "per_family": self.per_family,
            "confusion": self.confusion.tolist(),
        }


def evaluate(
    pred: Predictions,
    thresholds: np.ndarray,
    split: str = "eval",
    active: Sequence[int] | None = None,
) -> Report:
    """Full report for one prediction set.

    ``active`` restricts the macro averages and the confusion matrix to the
    heads that were trained, so per-module runs report on their own head.
    """
    heads = head_scores(pred.probs, pred.labels, thresholds, active)
    per_family: dict[str, dict[str, float]] = {}
    for family in ("sketch", "render"):
        mask = pred.families == family
        if mask.sum() == 0:
            continue
        sub = head_scores(pred.probs[mask], pred.labels[mask], thresholds, active)
        per_family[family] = {
            "n": int(mask.sum()),
            "argmax_accuracy": argmax_accuracy(
                pred.probs[mask], pred.labels[mask], active
            ),
            "macro_auroc": macro_auroc(pred.probs[mask], pred.labels[mask], active),
            "macro_f1": macro_f1(sub),
        }
    return Report(
        split=split,
        n=len(pred),
        argmax_accuracy=argmax_accuracy(pred.probs, pred.labels, active),
        macro_auroc=macro_auroc(pred.probs, pred.labels, active),
        macro_f1=macro_f1(heads),
        macro_precision=macro_precision(heads),
        macro_recall=macro_recall(heads),
        thresholds=thresholds,
        heads=heads,
        confusion=confusion(pred.probs, pred.labels, active),
        per_family=per_family,
    )


def format_report(report: Report, show_confusion: bool = False) -> str:
    """Render a report as a fixed-width table for the console and the log."""
    lines: list[str] = []
    lines.append(f"--- {report.split}  (n={report.n}) ---")
    lines.append(
        f"  argmax accuracy {report.argmax_accuracy:.3f}   "
        f"macro AUROC {report.macro_auroc:.3f}   macro F1 {report.macro_f1:.3f}   "
        f"macro P {report.macro_precision:.3f}   macro R {report.macro_recall:.3f}"
    )
    if report.per_family:
        parts = [
            f"{fam} n={v['n']} argmax={v['argmax_accuracy']:.3f} "
            f"AUROC={v['macro_auroc']:.3f} F1={v['macro_f1']:.3f}"
            for fam, v in report.per_family.items()
        ]
        lines.append("  by source family: " + " | ".join(parts))
    lines.append(
        f"  {'module':<10}{'n+':>4}{'acc':>7}{'prec':>7}{'rec':>7}{'F1':>7}{'thr':>7}"
    )
    for name, s in report.heads.items():
        j = registry.MODULE_ORDER.index(name)
        lines.append(
            f"  {name:<10}{s['n_pos']:>4}{s['accuracy']:>7.3f}{s['precision']:>7.3f}"
            f"{s['recall']:>7.3f}{s['f1']:>7.3f}{report.thresholds[j]:>7.2f}"
        )
    if show_confusion:
        names = list(report.heads.keys())
        lines.append("  confusion (rows=true, cols=argmax):")
        header = "".join(f"{n[:4]:>6}" for n in names)
        lines.append(f"  {'':<10}{header}")
        for i, name in enumerate(names):
            row = "".join(f"{v:>6}" for v in report.confusion[i])
            lines.append(f"  {name:<10}{row}")
    return "\n".join(lines)
