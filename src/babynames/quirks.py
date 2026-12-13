"""Known record-keeping quirks in the source files (see data/record_quirks.toml)."""

import tomllib
from dataclasses import dataclass
from pathlib import Path

from .ingest import SEXES


@dataclass(frozen=True, slots=True)
class Quirks:
    """Entries to leave out of the year-over-year lists. By default, none."""

    placeholders: frozenset[str] = frozenset()
    truncated: frozenset[tuple[int, str, str]] = frozenset()  # (year, sex, name)

    def hides(self, name: str, sex: str, year: int) -> bool:
        """Whether to skip this name in the lists comparing ``year`` with the year before."""
        return (
            name in self.placeholders
            or (year, sex, name) in self.truncated
            or (year - 1, sex, name) in self.truncated
        )


def load_quirks(path: Path) -> Quirks:
    with open(path, "rb") as f:
        raw = tomllib.load(f)
    return Quirks(
        placeholders=frozenset(raw["placeholders"]),
        truncated=frozenset(
            (group["year"], sex, name) for group in raw["truncated"] for sex in SEXES for name in group.get(sex, [])
        ),
    )
