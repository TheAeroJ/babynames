"""Write precompressed copies (.gz and .zst) next to text assets for the web server.

Caddy's ``file_server { precompressed zstd gzip }`` serves these copies directly, so
nothing is compressed per request. Run this over the final site directory after
the frontend build, so it covers the JS/CSS as well as the data.
"""

import gzip
from compression import zstd
from dataclasses import dataclass
from pathlib import Path

EXTENSIONS = {".json", ".js", ".mjs", ".css", ".html", ".svg", ".txt", ".xml", ".webmanifest"}
MIN_BYTES = 1024  # smaller files gain almost nothing
SIDECARS = (".gz", ".zst")


@dataclass(slots=True)
class CompressReport:
    files: int = 0
    raw_bytes: int = 0
    gzip_bytes: int = 0
    zstd_bytes: int = 0
    removed: int = 0


def compress_tree(root: Path) -> CompressReport:
    report = CompressReport()
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if path.suffix in SIDECARS:
            # Remove leftover copies whose source file is gone or too small now.
            source = path.with_suffix("")
            if not source.is_file() or source.stat().st_size < MIN_BYTES:
                path.unlink()
                report.removed += 1
            continue
        if path.suffix not in EXTENSIONS or path.stat().st_size < MIN_BYTES:
            continue
        data = path.read_bytes()
        gz = gzip.compress(data, compresslevel=9, mtime=0)  # mtime=0 keeps output reproducible
        zs = zstd.compress(data, level=19)
        path.with_name(path.name + ".gz").write_bytes(gz)
        path.with_name(path.name + ".zst").write_bytes(zs)
        report.files += 1
        report.raw_bytes += len(data)
        report.gzip_bytes += len(gz)
        report.zstd_bytes += len(zs)
    return report
