"""Read and validate the SSA national baby-name files (``names/yobYYYY.txt``).

Each file holds ``name,sex,count`` rows for one birth year, sorted by sex (F then M),
then by count descending, then by name ascending. A row's position within its sex
is the official SSA rank. See ``NationalReadMe.pdf``.

Validation is strict on purpose: when SSA publishes a new year, any change in format
should stop the build instead of silently producing wrong data.
"""

import re
from dataclasses import dataclass
from pathlib import Path

SEXES = ("F", "M")
MIN_COUNT = 5  # SSA privacy floor: rarer names are omitted from the files.

_FILE_RE = re.compile(r"yob(\d{4})\.txt")
# Every name in the 1880-2023 data is ASCII: one capital letter, then lowercase letters.
# The frontend relies on this when it normalizes user input, so a new data release
# that breaks the pattern must stop the build rather than slip through.
_NAME_RE = re.compile(r"[A-Z][a-z]{1,14}")


class DataError(ValueError):
    """A source file doesn't match the expected format."""


@dataclass(frozen=True, slots=True)
class YearData:
    year: int
    # sex -> (name, count) rows in rank order (index 0 is rank 1).
    ranked: dict[str, tuple[tuple[str, int], ...]]

    def total(self, sex: str) -> int:
        return sum(count for _, count in self.ranked[sex])


def read_year(path: Path, year: int) -> YearData:
    rows: dict[str, list[tuple[str, int]]] = {sex: [] for sex in SEXES}
    seen_m = False
    with path.open(encoding="ascii", newline="") as f:
        for lineno, raw in enumerate(f, 1):
            line = raw.rstrip("\r\n")
            where = f"{path.name}:{lineno}"
            if not line:
                raise DataError(f"{where}: blank line")
            parts = line.split(",")
            if len(parts) != 3:
                raise DataError(f"{where}: expected name,sex,count but got {line!r}")
            name, sex, count_s = parts
            if not _NAME_RE.fullmatch(name):
                raise DataError(f"{where}: unexpected name {name!r}")
            if sex not in SEXES:
                raise DataError(f"{where}: unexpected sex {sex!r}")
            if not count_s.isdigit():
                raise DataError(f"{where}: count is not a number: {count_s!r}")
            count = int(count_s)
            if count < MIN_COUNT:
                raise DataError(f"{where}: count {count} is below the floor of {MIN_COUNT}")

            if sex == "M":
                seen_m = True
            elif seen_m:
                raise DataError(f"{where}: F row after M rows")

            block = rows[sex]
            if block:
                prev_name, prev_count = block[-1]
                if (count, prev_name) > (prev_count, name) or (
                    count == prev_count and name == prev_name
                ):
                    raise DataError(
                        f"{where}: not sorted by count desc, name asc "
                        f"({prev_name},{prev_count} then {name},{count})"
                    )
            block.append((name, count))

    for sex in SEXES:
        if not rows[sex]:
            raise DataError(f"{path.name}: no {sex} rows")
        names = [name for name, _ in rows[sex]]
        if len(set(names)) != len(names):
            raise DataError(f"{path.name}: duplicate {sex} name")

    return YearData(year, {sex: tuple(rows[sex]) for sex in SEXES})


def read_all(names_dir: Path) -> list[YearData]:
    """Read every ``yobYYYY.txt`` in ``names_dir``. The years must be consecutive."""
    found: dict[int, Path] = {}
    for path in names_dir.iterdir():
        if m := _FILE_RE.fullmatch(path.name):
            found[int(m.group(1))] = path
    if not found:
        raise DataError(f"no yobYYYY.txt files in {names_dir}")

    first, last = min(found), max(found)
    missing = sorted(set(range(first, last + 1)) - found.keys())
    if missing:
        raise DataError(f"missing years: {missing}")
    return [read_year(found[year], year) for year in range(first, last + 1)]
