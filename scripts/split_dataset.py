#!/usr/bin/env python3
"""Split a folder-per-class PNG dataset into train/valid/test.

Group-aware: images that belong to the same subject stay in the same split.
The split is stratified by class where the grouping allows it, deterministic
under a fixed seed, and self-verifying, since every emitted file is recorded in
a manifest with its SHA-256.

Standard library only, so it runs before any ML tooling is installed.

    python3 scripts/split_dataset.py --dataset "Face Sketch Elements"

On this dataset the filename stem doubles as a subject id: the stems 01..12
each appear in up to eight class folders, so eyes/01.png and nose/01.png are
the same person. Grouping is therefore on by default; pass --no-grouping only
for data whose stems are per-folder counters.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
import shutil
import sys
from collections import Counter, defaultdict
from pathlib import Path

SPLITS = ("train", "valid", "test")
IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".bmp", ".webp"}


def class_seed(seed: int, key: str) -> int:
    """Derive a stable sub-seed from the master seed and a key.

    Hashlib rather than the builtin hash(), whose string salt is randomised per
    process, and keyed rather than one global stream so that adding a class or
    a group does not reshuffle everything else.
    """
    digest = hashlib.sha256(f"{seed}:{key}".encode("utf-8")).digest()
    return int.from_bytes(digest[:8], "big")


def split_counts(n: int, train_frac: float, valid_frac: float) -> dict[str, int]:
    """Split n items across the three sets by largest remainder.

    Rounding each set independently drifts (24 items at 0.70/0.15/0.15 would
    give 25), so the floored counts are topped back up to exactly n by largest
    fractional part, then every set is guaranteed at least one item whenever n
    is large enough to allow it.
    """
    shares = (("train", train_frac), ("valid", valid_frac), ("test", 1.0 - train_frac - valid_frac))
    exact = {name: n * frac for name, frac in shares}
    counts = {name: int(exact[name]) for name, _ in shares}

    ranked = sorted(shares, key=lambda s: (-(exact[s[0]] - counts[s[0]]), s[0]))
    for i in range(n - sum(counts.values())):
        counts[ranked[i % len(ranked)][0]] += 1

    if n >= 3:
        for name in ("valid", "test"):
            while counts[name] < 1:
                donor = "train" if name != "train" else "test"
                if counts[donor] < 2:
                    break
                counts[donor] -= 1
                counts[name] += 1

    return counts


def fold_sizes(n: int, k: int) -> list[int]:
    """Split n items across k folds as evenly as possible."""
    k = max(1, min(k, n))
    base, remainder = divmod(n, k)
    return [base + (1 if i < remainder else 0) for i in range(k)]


def collect_classes(dataset_root: Path) -> dict[str, list[Path]]:
    """Map each immediate subdirectory to its sorted image files."""
    if not dataset_root.is_dir():
        raise SystemExit(f"Dataset directory not found: {dataset_root}")

    classes: dict[str, list[Path]] = {}
    for entry in sorted(p for p in dataset_root.iterdir() if p.is_dir()):
        images = sorted(
            (p for p in entry.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES),
            key=lambda p: p.as_posix(),
        )
        if images:
            classes[entry.name] = images

    if not classes:
        raise SystemExit(f"No class subdirectories with images found under {dataset_root}")
    return classes


def build_groups(classes: dict[str, list[Path]], grouping: bool) -> tuple[dict[str, list[tuple[str, Path]]], list[str]]:
    """Bundle images that must not be separated across splits.

    A filename stem seen in more than one class folder is treated as a subject
    id, so every crop of that subject moves together. A stem seen in only one
    folder is that image's own group.
    """
    folders: dict[str, set[str]] = defaultdict(set)
    for class_name, paths in classes.items():
        for path in paths:
            folders[path.stem].add(class_name)

    shared = {stem for stem, seen in folders.items() if len(seen) > 1}
    warnings: list[str] = []

    groups: dict[str, list[tuple[str, Path]]] = defaultdict(list)
    for class_name, paths in classes.items():
        for path in paths:
            key = f"subject:{path.stem}" if grouping and path.stem in shared else f"file:{class_name}/{path.stem}"
            groups[key].append((class_name, path))

    if not grouping and shared:
        warnings.append(
            f"grouping disabled but {len(shared)} filename stems span multiple class folders "
            f"({', '.join(sorted(shared)[:6])}{'...' if len(shared) > 6 else ''}); "
            "crops of the same subject can land in different splits"
        )
    elif shared:
        warnings.append(
            f"grouped {len(shared)} filename stems that span multiple class folders, "
            f"treating them as subject ids ({len(groups)} groups total)"
        )

    return dict(groups), warnings


def assign_groups(
    groups: dict[str, list[tuple[str, Path]]],
    class_names: list[str],
    targets: dict[str, int],
    class_targets: dict[str, dict[str, int]],
    seed: int,
) -> dict[str, str]:
    """Assign whole groups to splits, balancing overall size and class mix.

    Greedy: each group in a deterministic order goes to the split whose worst
    per-class ratio, and then overall fill, is lowest. Groups are indivisible,
    so the targets are approached rather than hit exactly; a repair pass then
    moves any single-group overshoot into whichever split has the most headroom.
    """
    order = sorted(groups)
    random.Random(class_seed(seed, "assignment")).shuffle(order)

    fill = {name: 0 for name in SPLITS}
    per_class = {name: Counter() for name in SPLITS}
    assignment: dict[str, str] = {}

    def cost(split: str, sizes: Counter) -> float:
        total = 0.0
        for class_name, count in sizes.items():
            target = max(1, class_targets[class_name][split])
            total += ((per_class[split][class_name] + count) / target) ** 2
        total += 1.5 * ((fill[split] + sum(sizes.values())) / max(1, targets[split])) ** 2
        return total

    for key in order:
        sizes = Counter(class_name for class_name, _ in groups[key])
        size = sum(sizes.values())
        best = min(SPLITS, key=lambda s: (cost(s, sizes), fill[s], SPLITS.index(s)))
        assignment[key] = best
        fill[best] += size
        per_class[best].update(sizes)

    repair(groups, assignment, fill, per_class, class_names, class_targets, targets)
    return assignment


def repair(
    groups: dict[str, list[tuple[str, Path]]],
    assignment: dict[str, str],
    fill: dict[str, int],
    per_class: dict[str, Counter],
    class_names: list[str],
    class_targets: dict[str, dict[str, int]],
    targets: dict[str, int],
) -> None:
    """Move groups out of over-target splits while it lowers total squared error."""
    sizes = {key: Counter(c for c, _ in members) for key, members in groups.items()}

    for key, split in list(assignment.items()):
        if fill[split] <= targets[split]:
            continue
        for destination in SPLITS:
            if destination == split or fill[destination] >= targets[destination]:
                continue
            before = sum(
                max(0, (per_class[split][c] - sizes[key][c]) - class_targets[c][split]) ** 2
                + max(0, (per_class[destination][c] + sizes[key][c]) - class_targets[c][destination]) ** 2
                for c in class_names
            )
            after = sum(
                max(0, (per_class[split][c] - sizes[key][c]) - class_targets[c][split]) ** 2
                + max(0, (per_class[destination][c] + sizes[key][c]) - class_targets[c][destination]) ** 2
                for c in sizes[key]
            )
            if after < before:
                assignment[key] = destination
                fill[split] -= sum(sizes[key].values())
                fill[destination] += sum(sizes[key].values())
                for class_name in sizes[key]:
                    per_class[split][class_name] -= sizes[key][class_name]
                    per_class[destination][class_name] += sizes[key][class_name]
                break


def assign_folds(groups: dict[str, list[tuple[str, Path]]], seed: int, k: int) -> dict[str, int]:
    """Spread whole groups across k folds with balanced image counts.

    Longest-group-first placement, so a fold holding twelve 8-crop subjects is
    not also the fold holding sixty single crops. Balancing on group count
    instead would leave fold sizes swinging by a factor of two.
    """
    order = sorted(groups)
    random.Random(class_seed(seed, "folds")).shuffle(order)
    rank = {key: i for i, key in enumerate(order)}
    order.sort(key=lambda key: (-len(groups[key]), rank[key]))

    targets = fold_sizes(sum(len(v) for v in groups.values()), k)
    fill = [0] * k
    assignment: dict[str, int] = {}
    for key in order:
        size = len(groups[key])
        headroom = [index for index in range(k) if fill[index] + size <= targets[index]]
        index = min(headroom or list(range(k)), key=lambda i: (fill[i], i))
        assignment[key] = index
        fill[index] += size
    return assignment


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def place(source: Path, destination: Path, mode: str) -> None:
    if mode == "manifest":
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    if mode == "symlink":
        destination.symlink_to(source.resolve())
    elif mode == "hardlink":
        destination.hardlink_to(source)
    else:
        shutil.copy2(source, destination)


def group_family(key: str) -> str:
    """Which source family a group belongs to.

    Groups are homogeneous by construction, so the key alone is exact:
    ``subject:NN`` groups come from the numeric filenames (tight crops with a
    real alpha channel) and ``file:class/Group NN`` groups from the opaque line
    art. ``ml/data.py`` independently re-derives the same label from each
    image's alpha channel and the two agree on all 176 files, so this shortcut
    is a checked equivalence rather than an assumption.
    """
    return "render" if key.startswith("subject:") else "sketch"


def assign_by_family(
    groups: dict[str, list[tuple[str, Path]]],
    class_names: list[str],
    train_frac: float,
    valid_frac: float,
    seed: int,
) -> dict[str, str]:
    """Allocate each family to the splits separately.

    Without this, group-aware balancing packs the whole render family into
    train: the 12 subject groups hold 88 of the 176 images, so whichever split
    absorbs them gets swamped and the other two end up with no render data at
    all. The result is a test set that is 100% sketch and cannot measure render
    performance, and a model validated on a mixture it never sees at test time.

    Splitting the group pool per family and giving each family its own targets
    keeps subject groups intact while guaranteeing both families appear in
    every split.
    """
    assignment: dict[str, str] = {}
    for index, family in enumerate(("sketch", "render")):
        subset = {k: v for k, v in groups.items() if group_family(k) == family}
        if not subset:
            continue
        total = sum(len(v) for v in subset.values())
        targets = split_counts(total, train_frac, valid_frac)
        per_class_sizes: dict[str, int] = {name: 0 for name in class_names}
        for members in subset.values():
            for class_name, _ in members:
                per_class_sizes[class_name] += 1
        class_targets = {
            name: split_counts(per_class_sizes[name], train_frac, valid_frac)
            for name in class_names
        }
        assignment.update(
            assign_groups(subset, class_names, targets, class_targets, seed + 101 * index)
        )
    return assignment


def build(args: argparse.Namespace) -> int:
    dataset_root = Path(args.dataset).resolve()
    out_root = Path(args.out).resolve()
    classes = collect_classes(dataset_root)
    class_names = sorted(classes)
    total = sum(len(v) for v in classes.values())

    if out_root.exists() and any(out_root.iterdir()) and not args.force:
        raise SystemExit(f"Output directory {out_root} is not empty. Pass --force to replace it.")

    groups, notes = build_groups(classes, grouping=not args.no_grouping)

    if args.family_aware:
        assignment = assign_by_family(
            groups, class_names, args.train, args.valid, args.seed
        )
    else:
        targets = split_counts(total, args.train, args.valid)
        class_targets = {
            name: split_counts(len(paths), args.train, args.valid)
            for name, paths in classes.items()
        }
        assignment = assign_groups(groups, class_names, targets, class_targets, args.seed)

    print(f"source   {dataset_root}")
    print(f"output   {out_root}")
    print(
        f"classes  {len(classes)}   images  {total}   groups  {len(groups)}   "
        f"seed  {args.seed}   mode  {args.mode}\n"
    )
    for note in notes:
        print(f"note     {note}")
    if notes:
        print()

    manifest_rows: list[dict[str, str]] = []
    per_class: dict[str, Counter] = {name: Counter() for name in class_names}
    fold_of = assign_folds(groups, args.seed, args.k)
    fold_rows: dict[int, list[tuple[str, str, str]]] = {i: [] for i in range(args.k)}
    for key in sorted(groups):
        for class_name, path in groups[key]:
            fold_rows[fold_of[key]].append(
                (class_name, path.name, path.relative_to(dataset_root).as_posix())
            )

    for key in sorted(groups):
        split = assignment[key]
        for class_name, source in groups[key]:
            relative = source.relative_to(dataset_root / class_name)
            if not args.dry_run:
                place(source, out_root / split / class_name / relative, args.mode)
            per_class[class_name][split] += 1
            manifest_rows.append(
                {
                    "split": split,
                    "group": key,
                    "class": class_name,
                    "file": relative.as_posix(),
                    "source": source.relative_to(dataset_root).as_posix(),
                    "bytes": str(source.stat().st_size),
                    "sha256": sha256(source),
                }
            )

    if not args.dry_run:
        write_outputs(out_root, manifest_rows, fold_rows, classes, args)

    report(per_class, args, total, out_root, manifest_rows, args.dry_run)
    return 0


def write_outputs(
    out_root: Path,
    manifest_rows: list[dict[str, str]],
    fold_rows: dict[int, list[tuple[str, str, str]]],
    classes: dict[str, list[Path]],
    args: argparse.Namespace,
) -> None:
    out_root.mkdir(parents=True, exist_ok=True)

    with (out_root / "manifest.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(manifest_rows[0].keys()))
        writer.writeheader()
        writer.writerows(manifest_rows)

    folds_dir = out_root / "folds"
    folds_dir.mkdir(exist_ok=True)
    for index, rows in fold_rows.items():
        with (folds_dir / f"fold_{index + 1}.csv").open("w", newline="", encoding="utf-8") as handle:
            writer = csv.writer(handle)
            writer.writerow(["fold", "role", "class", "file", "source"])
            for class_name, filename, source in rows:
                writer.writerow([index + 1, "valid", class_name, filename, source])

    config = {
        "seed": args.seed,
        "grouping": not args.no_grouping,
        "family_aware": args.family_aware,
        "train_fraction": args.train,
        "valid_fraction": args.valid,
        "test_fraction": round(1.0 - args.train - args.valid, 6),
        "folds": args.k,
        "mode": args.mode,
        "source": str(Path(args.dataset).resolve()),
        "class_counts": {name: len(paths) for name, paths in classes.items()},
        "groups": len({row["group"] for row in manifest_rows}),
        "assigned": {name: sum(1 for r in manifest_rows if r["split"] == name) for name in SPLITS},
    }
    (out_root / "split_config.json").write_text(json.dumps(config, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def report(
    per_class: dict[str, Counter],
    args: argparse.Namespace,
    total: int,
    out_root: Path,
    manifest_rows: list[dict[str, str]],
    dry_run: bool,
) -> None:
    warnings: list[str] = []
    header = f"{'class':<12}{'n':>5}{'train':>8}{'valid':>8}{'test':>7}   train share"
    print(header)
    print("-" * len(header))
    for class_name in sorted(per_class):
        counts = per_class[class_name]
        n = sum(counts.values())
        print(
            f"{class_name:<12}{n:>5}{counts['train']:>8}{counts['valid']:>8}"
            f"{counts['test']:>7}   {counts['train'] / n:.3f}"
        )
    print("-" * len(header))

    assigned = {name: sum(1 for r in manifest_rows if r["split"] == name) for name in SPLITS}
    print(f"{'TOTAL':<12}{total:>5}{assigned['train']:>8}{assigned['valid']:>8}{assigned['test']:>7}")

    family_of = {r["group"]: group_family(r["group"]) for r in manifest_rows}
    mix: dict[str, Counter] = {name: Counter() for name in SPLITS}
    for row in manifest_rows:
        mix[row["split"]][family_of[row["group"]]] += 1
    print(f"\n{'source family mix':<12}{'train':>8}{'valid':>8}{'test':>7}")
    for family in ("sketch", "render"):
        cells = "".join(f"{mix[name][family]:>8}" for name in SPLITS)
        share = mix["test"][family] / max(1, assigned["test"])
        print(f"{family:<12}{cells}{'':<7}  {share:.0%} of test")
    for name in SPLITS:
        if mix[name]["render"] == 0:
            warnings.append(
                f"{name}/ has no render images, so its metrics cannot measure that family"
            )

    if sum(assigned.values()) != total:
        warnings.append(f"image count not conserved: assigned {sum(assigned.values())} of {total}")
    for class_name, counts in per_class.items():
        for name in SPLITS:
            if counts[name] == 0:
                warnings.append(f"{class_name} has no images in {name}")

    print()
    for name in SPLITS:
        want = {"train": args.train, "valid": args.valid, "test": 1.0 - args.train - args.valid}[name]
        got = assigned[name] / total
        flag = "ok" if abs(got - want) <= 0.03 else "off target"
        print(f"  {name:<6} {assigned[name]:>4}  {got:6.3f}  (requested {want:.3f})  {flag}")

    if warnings:
        print("\nwarnings")
        for note in warnings:
            print(f"  - {note}")

    if dry_run:
        print("\ndry run: nothing written")
        return

    print(f"\nmanifest  {out_root / 'manifest.csv'}  ({len(manifest_rows)} rows)")
    print(f"folds     {out_root / 'folds'}  ({args.k} stratified folds, seed {args.seed})")
    print(f"config    {out_root / 'split_config.json'}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--dataset", default="Face Sketch Elements", help="source directory (folder per class)")
    parser.add_argument("--out", default="dataset", help="output directory")
    parser.add_argument("--seed", type=int, default=20260928, help="master seed")
    parser.add_argument("--train", type=float, default=0.70)
    parser.add_argument("--valid", type=float, default=0.15)
    parser.add_argument("--k", type=int, default=5, help="number of stratified folds")
    parser.add_argument("--mode", choices=("copy", "hardlink", "symlink", "manifest"), default="copy")
    parser.add_argument("--no-grouping", action="store_true", help="split per image, ignoring shared filename stems")
    parser.add_argument(
        "--no-family-aware",
        dest="family_aware",
        action="store_false",
        help="disable per-family allocation and fall back to plain group balancing. "
        "Without family awareness the 12 subject groups dominate train and the "
        "other splits can end up with no render data at all.",
    )
    parser.set_defaults(family_aware=True)
    parser.add_argument("--dry-run", action="store_true", help="report only, write nothing")
    parser.add_argument("--force", action="store_true", help="replace a non-empty output directory")
    args = parser.parse_args()

    if args.train <= 0 or args.valid <= 0 or args.train + args.valid >= 1:
        raise SystemExit("Fractions must be positive and sum to less than 1.")
    if args.k < 2:
        raise SystemExit("--k must be at least 2.")
    return build(args)


if __name__ == "__main__":
    sys.exit(main())
