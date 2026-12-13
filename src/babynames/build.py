"""Turn the validated year files into the static JSON files the web app loads.

Output layout (see docs/DESIGN.md §6.3), all paths relative to the output directory:

    meta.json               year range, per-year totals, shard list, data version
    search/top.json         the most popular names, for instant type-ahead
    search/{a..z}.json      every name, one file per first letter
    names/{prefix}.json     full year-by-year series for names starting with prefix
    families/{prefix}.json  spelling-variant families, sharded like names/
    years/{year}.json       top 100, climbers, fallers and debuts for one year
    stories.json            the stories on the Discover page (see stories.py)
    race.json               the top names of every year, for the animated race
    games/decade.json       name clues for the Guess the Decade game (see games.py)
    letters/{first,last}-{letter}.json  the names behind a letter's share, year by year
    years/{year}-{sex}.json every name listed for that year and sex, in rank order

Search rows are ``[name, female_total, male_total]``, sorted alphabetically.

A name shard looks like::

    {"Mary": {"F": {"y0": 1880, "c": [7065, ...], "r": [1, ...]}, "M": {...}}}

``c`` and ``r`` hold the count and the official rank for each year from ``y0`` through
the series' last year. A 0 in both means the name was below the 5-per-year floor that year.
Some names also have (see families.py and trends.py):

    "fam"    the leading name of its spelling family, which is its key in families/
    "trend"  a label for its history and the year that label hinges on: ["fad", 1974]
    "sim"    names for the same sex whose popularity rose and fell most like it, best first

To find a name's shard, the client lowercases the name and picks the longest key in
``meta.shards`` that is a prefix of it (see ``shard_for``).
"""

import bisect
import hashlib
import json
import math
import shutil
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from .families import Overrides, describe_changes, group, name_stats
from .games import decade_clues
from .ingest import SEXES, YearData
from .quirks import Quirks
from .stories import build_stories, letter_names
from .trends import MIN_TREND_BIRTHS, describe, popularity, shape, similar_names

SCHEMA_VERSION = 1
# Update this by hand during each manual data refresh. It is the "as of" date in NationalReadMe.pdf.
SOURCE_VINTAGE = "2026-03-01"

SEARCH_TOP_N = 10_000
YEAR_TOP_N = 100
RACE_TOP_N = 15  # the race shows 10; the extra names are on their way in or out
MOVERS_N = 10
MOVERS_MAX_RANK = 1000  # only names ranked this high in either year count as movers
# Uncompressed size before a 2-letter shard is split by its third letter, and so on.
# Numeric JSON compresses roughly 3x, so this keeps each fetch under the
# 100 KB compressed budget in docs/DESIGN.md §7.
SHARD_MAX_BYTES = 200_000


@dataclass(slots=True)
class Series:
    y0: int
    counts: list[int] = field(default_factory=list)
    ranks: list[int] = field(default_factory=list)

    @property
    def total(self) -> int:
        return sum(self.counts)

    def to_json(self) -> dict:
        return {"y0": self.y0, "c": self.counts, "r": self.ranks}


def build_series(years: list[YearData]) -> dict[str, dict[str, Series]]:
    """Return name -> sex -> dense Series, with 0 for years the name is absent."""
    series: dict[str, dict[str, Series]] = defaultdict(dict)
    for yd in years:
        for sex in SEXES:
            for rank, (name, count) in enumerate(yd.ranked[sex], 1):
                s = series[name].get(sex)
                if s is None:
                    s = series[name][sex] = Series(yd.year)
                gap = yd.year - (s.y0 + len(s.counts))
                if gap:
                    s.counts.extend([0] * gap)
                    s.ranks.extend([0] * gap)
                s.counts.append(count)
                s.ranks.append(rank)
    return dict(series)


def _dumps(obj) -> str:
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=True)


def plan_shards(sizes: dict[str, int], max_bytes: int = SHARD_MAX_BYTES) -> dict[str, list[str]]:
    """Group lowercase names into shards keyed by prefix.

    Names are grouped by their first two letters. A group larger than ``max_bytes``
    is split by the next letter, and so on. A name exactly as long as a split
    prefix stays in that prefix's shard. This makes "longest matching key" the
    right lookup rule.
    """
    plan: dict[str, list[str]] = {}

    def place(prefix: str, names: list[str]) -> None:
        if sum(sizes[n] for n in names) <= max_bytes or all(len(n) <= len(prefix) for n in names):
            plan[prefix] = names
            return
        k = len(prefix) + 1
        stay = [n for n in names if len(n) < k]
        if stay:
            plan[prefix] = stay
        groups: dict[str, list[str]] = defaultdict(list)
        for n in names:
            if len(n) >= k:
                groups[n[:k]].append(n)
        for sub in sorted(groups):
            place(sub, groups[sub])

    top: dict[str, list[str]] = defaultdict(list)
    for n in sorted(sizes):
        top[n[:2]].append(n)
    for prefix in sorted(top):
        place(prefix, top[prefix])
    return plan


def shard_for(name: str, keys: set[str]) -> str:
    """The client's lookup rule: the longest shard key that is a prefix of the name."""
    lower = name.lower()
    for k in range(len(lower), 1, -1):
        if lower[:k] in keys:
            return lower[:k]
    raise KeyError(name)


def change_score(count: int, total: int, prev_count: int, prev_total: int) -> float:
    """How far a name's share of births moved, measured against chance (a two-proportion z-score).

    Comparing ranks or percentages rewards rare names, where a few extra births look like a
    huge jump. Comparing raw births rewards names that are simply common. Dividing the
    change in share by the variation expected from chance alone balances the two. Using
    shares also cancels out years when births as a whole rose or fell.
    """
    pooled = (count + prev_count) / (total + prev_total)
    chance = math.sqrt(pooled * (1 - pooled) * (1 / total + 1 / prev_total))
    return (count / total - prev_count / prev_total) / chance if chance else 0.0


def _year_summary(
    yd: YearData, prev: YearData | None, debut_year: dict[tuple[str, str], int], quirks: Quirks
) -> dict:
    out: dict = {
        "year": yd.year,
        "total": {sex: yd.total(sex) for sex in SEXES},
        "distinct": {sex: len(yd.ranked[sex]) for sex in SEXES},
        "top": {},
        "climbers": {},
        "fallers": {},
        "debuts": {},
    }
    for sex in SEXES:
        rows = yd.ranked[sex]
        cur_rank = {name: r for r, (name, _) in enumerate(rows, 1)}
        prev_rank = {name: r for r, (name, _) in enumerate(prev.ranked[sex], 1)} if prev else {}

        # [name, count, previous rank or null]; the rank is the row's position.
        out["top"][sex] = [[name, count, prev_rank.get(name)] for name, count in rows[:YEAR_TOP_N]]

        if prev is None:  # the first year has nothing to compare against
            out["climbers"][sex] = out["fallers"][sex] = out["debuts"][sex] = None
            continue

        # Rows: [name, count, previous count], biggest change first.
        now, before = dict(rows), dict(prev.ranked[sex])
        total, prev_total = yd.total(sex), prev.total(sex)
        scores = {
            name: change_score(now[name], total, before[name], prev_total)
            for name in now
            if name in before
            and min(cur_rank[name], prev_rank[name]) <= MOVERS_MAX_RANK
            and not quirks.hides(name, sex, yd.year)
        }
        climbers = sorted((n for n in scores if scores[n] > 0), key=lambda n: (-scores[n], n))
        fallers = sorted((n for n in scores if scores[n] < 0), key=lambda n: (scores[n], n))
        out["climbers"][sex] = [[n, now[n], before[n]] for n in climbers[:MOVERS_N]]
        out["fallers"][sex] = [[n, now[n], before[n]] for n in fallers[:MOVERS_N]]

        # Rows are already in rank order, so the first matches are the biggest debuts.
        out["debuts"][sex] = [
            [name, count]
            for name, count in rows
            if debut_year[(name, sex)] == yd.year and not quirks.hides(name, sex, yd.year)
        ][:MOVERS_N]
    return out


def _year_names(yd: YearData, prev: YearData | None, sex: str) -> list[list]:
    """Every name for one year and sex: ``[name, count, previous rank or null]`` in rank order.

    Only the top ``MOVERS_MAX_RANK`` rows carry the previous rank; the rest are
    ``[name, count]``. Further down, most names are tied and ranked alphabetically, so
    movement there is noise, and leaving it out keeps the file in the fetch budget.
    """
    prev_rank = {name: r for r, (name, _) in enumerate(prev.ranked[sex], 1)} if prev else {}
    return [
        [name, count, prev_rank.get(name)] if rank <= MOVERS_MAX_RANK else [name, count]
        for rank, (name, count) in enumerate(yd.ranked[sex], 1)
    ]


def _race_years(years: list[YearData], sex: str) -> list[list]:
    """Each year's top names for the race, as ``[name, count]`` in rank order.

    The race compares each name with the year before. A name that wasn't in that year's list
    has its earlier count added: ``[name, count, previous count]``, with 0 if it wasn't recorded.
    """
    out: list[list] = []
    for i, yd in enumerate(years):
        before = dict(years[i - 1].ranked[sex]) if i else {}
        listed = {row[0] for row in out[-1]} if out else before
        out.append(
            [
                [name, count] if i == 0 or name in listed else [name, count, before.get(name, 0)]
                for name, count in yd.ranked[sex][:RACE_TOP_N]
            ]
        )
    return out


def _family_entry(members: list[str], series: dict[str, dict[str, Series]], years: list[YearData]) -> dict:
    """A family's members with their totals, and its combined history for each sex.

    The combined rank is the place the summed count would take on that year's real list.
    """
    entry: dict = {
        "members": [[n, *(series[n][sex].total if sex in series[n] else 0 for sex in SEXES)] for n in members]
    }
    for sex in SEXES:
        parts = [series[n][sex] for n in members if sex in series[n]]
        if not parts:
            continue
        y0 = min(s.y0 for s in parts)
        counts = [0] * (max(s.y0 + len(s.counts) for s in parts) - y0)
        for s in parts:
            for i, count in enumerate(s.counts, s.y0 - y0):
                counts[i] += count
        ranks = [
            # Counts are listed highest first, so search on their negatives.
            bisect.bisect_left(years[y0 - years[0].year + i].ranked[sex], -c, key=lambda row: -row[1]) + 1 if c else 0
            for i, c in enumerate(counts)
        ]
        entry[sex] = {"y0": y0, "c": counts, "r": ranks}
    return entry


@dataclass(slots=True)
class BuildReport:
    files: int
    shards: int
    largest_shard: tuple[str, int]
    version: str
    families: int
    family_changes: list[str]  # compared with the build this one replaced


def build(
    years: list[YearData], out_dir: Path, quirks: Quirks = Quirks(), overrides: Overrides = Overrides()
) -> BuildReport:
    old_families = _read_families(out_dir)
    _prepare_out_dir(out_dir)
    series = build_series(years)
    outputs: dict[str, str] = {}  # relative path -> JSON text

    # --- families ---
    births = [sum(yd.total(sex) for sex in SEXES) for yd in years]
    families = group(name_stats(series, births, years[0].year), overrides)
    leader_of = {name: leader for leader, members in families.items() for name in members}
    family_entries = {leader: _dumps(_family_entry(members, series, years)) for leader, members in families.items()}
    family_plan = _write_shards("families", family_entries, outputs)

    # --- trend labels and similar names ---
    first_year = years[0].year
    year_totals = {sex: [yd.total(sex) for yd in years] for sex in SEXES}
    not_names = quirks.placeholders | {name for _, _, name in quirks.truncated}
    trends, shapes, curves = {}, {}, {}
    for name, by_sex in series.items():
        if name in not_names or sum(s.total for s in by_sex.values()) < MIN_TREND_BIRTHS:
            continue
        curve = curves[name] = popularity(by_sex, year_totals, first_year)
        trends[name] = describe(by_sex, curve, first_year)
        shapes[name] = shape(by_sex, curve)
    similar = similar_names(shapes, leader_of)
    outputs["stories.json"] = _dumps(build_stories(years, series, curves, trends, leader_of))
    outputs["race.json"] = _dumps({sex: _race_years(years, sex) for sex in SEXES})
    outputs["games/decade.json"] = _dumps(decade_clues(years, series, leader_of, quirks))
    for key, entry in letter_names(years).items():
        outputs[f"letters/{key}.json"] = _dumps(entry)

    # --- name shards ---
    entries = {}
    for name, by_sex in series.items():
        entry: dict = {sex: s.to_json() for sex, s in by_sex.items()}
        if name in leader_of:
            entry["fam"] = leader_of[name]
        if trend := trends.get(name):
            entry["trend"] = trend.to_json()
        if name in similar:
            entry["sim"] = similar[name]
        entries[name] = _dumps(entry)
    plan = _write_shards("names", entries, outputs)

    # --- search ---
    totals = {
        name: [by_sex[sex].total if sex in by_sex else 0 for sex in SEXES]
        for name, by_sex in series.items()
    }
    rows = [[name, *totals[name]] for name in sorted(series)]
    popular = sorted(rows, key=lambda r: (-(r[1] + r[2]), r[0]))[:SEARCH_TOP_N]
    outputs["search/top.json"] = _dumps(sorted(popular))
    by_letter: dict[str, list] = defaultdict(list)
    for row in rows:
        by_letter[row[0][0].lower()].append(row)
    for letter, letter_rows in by_letter.items():
        outputs[f"search/{letter}.json"] = _dumps(letter_rows)

    # --- years ---
    debut_year = {(name, sex): s.y0 for name, by_sex in series.items() for sex, s in by_sex.items()}
    for i, yd in enumerate(years):
        prev = years[i - 1] if i else None
        outputs[f"years/{yd.year}.json"] = _dumps(_year_summary(yd, prev, debut_year, quirks))
        for sex in SEXES:
            outputs[f"years/{yd.year}-{sex}.json"] = _dumps(_year_names(yd, prev, sex))

    # --- meta ---
    # Hash the outputs, so the version changes exactly when any served data changes.
    digest = hashlib.sha256()
    for path in sorted(outputs):
        digest.update(path.encode())
        digest.update(outputs[path].encode())
    version = digest.hexdigest()[:12]
    outputs["meta.json"] = _dumps(
        {
            "schema": SCHEMA_VERSION,
            "version": version,
            "source": "U.S. Social Security Administration, national baby names",
            "vintage": SOURCE_VINTAGE,
            "years": [years[0].year, years[-1].year],
            "totals": year_totals,
            "distinct": {sex: [len(yd.ranked[sex]) for yd in years] for sex in SEXES},
            "shards": sorted(plan),
            "familyShards": sorted(family_plan),
            "letters": sorted(by_letter),
        }
    )

    for rel, text in outputs.items():
        path = out_dir / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="ascii")

    largest = max((k for k in outputs if k.startswith("names/")), key=lambda k: len(outputs[k]))
    changes = describe_changes(old_families, families) if old_families else []
    return BuildReport(len(outputs), len(plan), (largest, len(outputs[largest])), version, len(families), changes)


def _write_shards(folder: str, entries: dict[str, str], outputs: dict[str, str]) -> dict[str, list[str]]:
    """Add ``{folder}/{prefix}.json`` files holding ``entries`` (name -> JSON text) to ``outputs``."""
    by_lower = {name.lower(): name for name in entries}
    plan = plan_shards({lower: len(entries[name]) + len(name) + 4 for lower, name in by_lower.items()})
    for key, lowers in plan.items():
        body = ",".join(f'"{by_lower[n]}":{entries[by_lower[n]]}' for n in lowers)
        outputs[f"{folder}/{key}.json"] = "{" + body + "}"
    return plan


def _read_families(out_dir: Path) -> dict[str, list[str]]:
    """The families in an earlier build, if there is one."""
    families = {}
    for path in sorted((out_dir / "families").glob("*.json")):
        for leader, entry in json.loads(path.read_text()).items():
            families[leader] = [row[0] for row in entry["members"]]
    return families


def _prepare_out_dir(out_dir: Path) -> None:
    """Empty the output directory so stale shards don't linger.

    To avoid deleting the wrong thing, only a missing or empty directory, or one
    holding a previous build (it has a meta.json), is cleared.
    """
    if out_dir.exists():
        if any(out_dir.iterdir()) and not (out_dir / "meta.json").is_file():
            raise SystemExit(f"refusing to clear {out_dir}: it isn't empty and has no meta.json from a previous build")
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
