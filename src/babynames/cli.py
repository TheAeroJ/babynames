import argparse
import csv
import sys
import time
from pathlib import Path

from .build import build, build_series
from .compress import compress_tree
from .families import MIN_SCORE, compare, group, load_overrides, name_stats
from .ingest import DataError, read_all
from .quirks import load_quirks
from .sounds import sound_keys

DEFAULT_NAMES = Path("names")
DEFAULT_QUIRKS = Path("data/record_quirks.toml")
DEFAULT_OVERRIDES = Path("data/name_families.toml")
DEFAULT_OUT = Path("web/static/data")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="babynames", description="Baby Names Explorer data tools")
    sub = parser.add_subparsers(dest="command", required=True)

    p_build = sub.add_parser("build", help="validate names/ and generate the app's data files")
    p_build.add_argument("--names", type=Path, default=DEFAULT_NAMES, help=f"source directory (default: {DEFAULT_NAMES})")
    p_build.add_argument("--quirks", type=Path, default=DEFAULT_QUIRKS, help=f"record-keeping quirks to keep out of the movers lists (default: {DEFAULT_QUIRKS})")
    p_build.add_argument("--families", type=Path, default=DEFAULT_OVERRIDES, help=f"name-family corrections (default: {DEFAULT_OVERRIDES})")
    p_build.add_argument("--out", type=Path, default=DEFAULT_OUT, help=f"output directory (default: {DEFAULT_OUT})")

    p_comp = sub.add_parser("compress", help="write .gz/.zst copies of text assets for the web server")
    p_comp.add_argument("root", type=Path, help="site directory to compress, e.g. web/build")

    p_fam = sub.add_parser("families", help="review how spelling variants are grouped")
    p_fam.add_argument("--names", type=Path, default=DEFAULT_NAMES)
    p_fam.add_argument("--families", type=Path, default=DEFAULT_OVERRIDES)
    fam_sub = p_fam.add_subparsers(dest="action", required=True)
    p_review = fam_sub.add_parser("review", help="explain why each name is or isn't in a name's family")
    p_review.add_argument("--name", required=True)
    p_close = fam_sub.add_parser("borderline", help="print close calls as CSV, most common names first")
    p_close.add_argument("--margin", type=float, default=0.05, help="how far from the cutoff counts as close")
    p_close.add_argument("--limit", type=int, default=200)

    args = parser.parse_args(argv)
    start = time.perf_counter()

    if args.command == "build":
        try:
            years = read_all(args.names)
        except DataError as e:
            parser.exit(1, f"data error: {e}\n")
        rows = sum(len(yd.ranked[s]) for yd in years for s in yd.ranked)
        report = build(years, args.out, load_quirks(args.quirks), load_overrides(args.families))
        name, size = report.largest_shard
        print(f"read {rows:,} rows for {years[0].year}-{years[-1].year}")
        print(f"wrote {report.files:,} files ({report.shards} name shards; largest {name} at {size / 1000:.0f} KB raw) to {args.out}")
        print(f"grouped spellings into {report.families:,} name families")
        if report.family_changes:
            print("families changed since the last build:", *report.family_changes, sep="\n")
        print(f"data version {report.version}")

    elif args.command == "compress":
        r = compress_tree(args.root)
        if r.files:
            print(
                f"compressed {r.files:,} files: {r.raw_bytes / 1e6:.1f} MB -> "
                f"{r.gzip_bytes / 1e6:.1f} MB gzip, {r.zstd_bytes / 1e6:.1f} MB zstd"
            )
        if r.removed:
            print(f"removed {r.removed} stale compressed copies")

    elif args.command == "families":
        years = read_all(args.names)
        births = [sum(yd.total(s) for s in yd.ranked) for yd in years]
        stats = name_stats(build_series(years), births, years[0].year)
        families = group(stats, load_overrides(args.families))
        if args.action == "review":
            name = args.name.strip().capitalize()
            if name not in stats:
                parser.exit(1, f"{name} isn't in the data, or is too rare to be grouped\n")
            _review(name, stats, families)
        else:
            _borderline(stats, families, args.margin, args.limit)
        return 0

    print(f"done in {time.perf_counter() - start:.1f}s")
    return 0


def _review(name, stats, families) -> None:
    leader = next((lead for lead, members in families.items() if name in members), None)
    members = families.get(leader, [])
    base = leader or name
    print(f"{name} is in the {leader} family" if leader else f"{name} isn't in a family")
    print(f"\nMembers, compared with {base}:" if members else "", end="\n" if members else "")
    for m in members[1:]:
        match = compare(stats, m, base)
        print(" ", match.explain() if match.accepted else match.explain() + " (but merged by hand)")
    keys = sound_keys(base)
    others = [n for n in stats if n not in members and n != base and not keys.isdisjoint(sound_keys(n))]
    print(f"\nSound similar, but not in the family (the {min(15, len(others))} most common):")
    for n in sorted(others, key=lambda n: -stats[n].total)[:15]:
        match = compare(stats, n, base)
        print(" ", match.explain() + (" (but kept apart by hand, or closer to another name)" if match.accepted else ""))


def _borderline(stats, families, margin: float, limit: int) -> None:
    leader_of = {name: leader for leader, members in families.items() for name in members}
    leaders_by_key: dict[str, list[str]] = {}
    for leader in families:
        for key in sound_keys(leader):
            leaders_by_key.setdefault(key, []).append(leader)
    rows = []
    for name in stats:
        for leader in {lead for key in sound_keys(name) for lead in leaders_by_key.get(key, [])}:
            if leader == name or stats[leader].total < stats[name].total:
                continue
            match = compare(stats, name, leader)
            if abs(match.score - MIN_SCORE) <= margin:
                rows.append((stats[name].total, name, leader, f"{match.score:.3f}", leader_of.get(name) == leader))
    rows.sort(key=lambda r: (-r[0], r[1], r[2]))
    out = csv.writer(sys.stdout)
    out.writerow(["births", "name", "leader", "score", "grouped"])
    out.writerows(rows[:limit])
