import argparse
import time
from pathlib import Path

from .build import build
from .compress import compress_tree
from .ingest import DataError, read_all
from .quirks import load_quirks

DEFAULT_NAMES = Path("names")
DEFAULT_QUIRKS = Path("data/record_quirks.toml")
DEFAULT_OUT = Path("web/static/data")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="babynames", description="Baby Names Explorer data tools")
    sub = parser.add_subparsers(dest="command", required=True)

    p_build = sub.add_parser("build", help="validate names/ and generate the app's data files")
    p_build.add_argument("--names", type=Path, default=DEFAULT_NAMES, help=f"source directory (default: {DEFAULT_NAMES})")
    p_build.add_argument("--quirks", type=Path, default=DEFAULT_QUIRKS, help=f"record-keeping quirks to keep out of the movers lists (default: {DEFAULT_QUIRKS})")
    p_build.add_argument("--out", type=Path, default=DEFAULT_OUT, help=f"output directory (default: {DEFAULT_OUT})")

    p_comp = sub.add_parser("compress", help="write .gz/.zst copies of text assets for the web server")
    p_comp.add_argument("root", type=Path, help="site directory to compress, e.g. web/build")

    args = parser.parse_args(argv)
    start = time.perf_counter()

    if args.command == "build":
        try:
            years = read_all(args.names)
        except DataError as e:
            parser.exit(1, f"data error: {e}\n")
        rows = sum(len(yd.ranked[s]) for yd in years for s in yd.ranked)
        report = build(years, args.out, load_quirks(args.quirks))
        name, size = report.largest_shard
        print(f"read {rows:,} rows for {years[0].year}-{years[-1].year}")
        print(f"wrote {report.files:,} files ({report.shards} name shards; largest {name} at {size / 1000:.0f} KB raw) to {args.out}")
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

    print(f"done in {time.perf_counter() - start:.1f}s")
    return 0
