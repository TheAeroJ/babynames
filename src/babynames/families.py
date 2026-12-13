"""Group spelling variants of the same name into families (docs/DESIGN.md §5.8).

A name joins a family only if it matches the family's most popular name directly, never
through another member. That stops chains such as Mary -> Marie -> Maria -> Mario.

Two names match when they share a sound key (see sounds.py) and score at least
``MIN_SCORE``. The score is mostly how alike their popularity curves are: real variants
rise and fall together, while look-alikes such as Kathy and Katie belong to different eras.
"""

import math
import tomllib
from collections import defaultdict
from dataclasses import dataclass, field
from itertools import combinations
from pathlib import Path

from .sounds import has_stressed_ending, sound_keys, stressed_vowel, syllables

MIN_LEADER_BIRTHS = 500  # decision D9
MIN_MEMBER_BIRTHS = 100  # below this, the popularity curve is too patchy to judge
MIN_SCORE = 0.72
MAX_SEX_GAP = 0.85  # Daniel and Danielle sound alike on paper, but share almost no one
SEX_GAP_COST = 0.15
EXTRA_EDIT_COST = 0.03
SYLLABLE_COST = 0.12  # Carol, Carl
ENDING_COST = 0.12  # Christine, Kristen
STRESS_COST = 0.3  # Alana, Alina
CURVE_WINDOW = 3  # years either side, to smooth small counts


@dataclass(slots=True)
class NameStats:
    total: int
    female_share: float
    curve: list[float]  # share of births by year, smoothed, square-rooted, unit length


@dataclass(frozen=True, slots=True)
class Match:
    """How one name compares with a possible family leader."""

    name: str
    leader: str
    same_sound: bool
    curve: float  # 0 to 1
    sex_gap: float  # 0 to 1
    edits: int
    syllable_gap: int
    endings_differ: bool
    stress_differs: bool

    @property
    def score(self) -> float:
        return (
            self.curve
            - SEX_GAP_COST * self.sex_gap
            - EXTRA_EDIT_COST * max(0, self.edits - 2)
            - SYLLABLE_COST * self.syllable_gap
            - ENDING_COST * self.endings_differ
            - STRESS_COST * self.stress_differs
        )

    @property
    def accepted(self) -> bool:
        return self.same_sound and self.sex_gap <= MAX_SEX_GAP and self.score >= MIN_SCORE

    def explain(self) -> str:
        if not self.same_sound:
            verdict = "no: doesn't sound the same"
        elif self.sex_gap > MAX_SEX_GAP:
            verdict = "no: given to opposite sexes"
        elif self.score < MIN_SCORE:
            verdict = f"no: score below {MIN_SCORE}"
        else:
            verdict = "yes"
        return (
            f"{self.name:<16} score {self.score:.2f}  curve {self.curve:.2f}  "
            f"sex gap {self.sex_gap:.2f}  edits {self.edits}  {verdict}"
        )


@dataclass(slots=True)
class Overrides:
    """Hand corrections from data/name_families.toml, applied on top of the algorithm."""

    merge: list[list[str]] = field(default_factory=list)  # the first name leads
    split: set[frozenset[str]] = field(default_factory=set)  # every pair to keep apart
    exclude: set[str] = field(default_factory=set)

    def apart(self, name: str, *others: str) -> bool:
        return any(frozenset((name, other)) in self.split for other in others)


def load_overrides(path: Path) -> Overrides:
    with open(path, "rb") as f:
        raw = tomllib.load(f)
    return Overrides(
        merge=raw.get("merge", []),
        split={frozenset(pair) for names in raw.get("split", []) for pair in combinations(names, 2)},
        exclude=set(raw.get("exclude", [])),
    )


def name_stats(series: dict, births_by_year: list[int], first_year: int) -> dict[str, NameStats]:
    """Stats for every name common enough to be in a family. ``series`` is from build_series."""
    stats = {}
    for name, by_sex in series.items():
        total = sum(s.total for s in by_sex.values())
        if total < MIN_MEMBER_BIRTHS:
            continue
        counts = [0] * len(births_by_year)
        for s in by_sex.values():
            for i, count in enumerate(s.counts, s.y0 - first_year):
                counts[i] += count
        share = [c / births for c, births in zip(counts, births_by_year)]
        w = CURVE_WINDOW
        curve = [math.sqrt(sum(share[max(0, i - w) : i + w + 1])) for i in range(len(share))]
        length = math.hypot(*curve)
        stats[name] = NameStats(
            total, by_sex["F"].total / total if "F" in by_sex else 0.0, [v / length for v in curve]
        )
    return stats


def compare(stats: dict[str, NameStats], name: str, leader: str) -> Match:
    a, b = stats[name], stats[leader]
    return Match(
        name,
        leader,
        same_sound=not sound_keys(name).isdisjoint(sound_keys(leader)),
        curve=math.sumprod(a.curve, b.curve),
        sex_gap=abs(a.female_share - b.female_share),
        edits=edit_distance(name.lower(), leader.lower()),
        syllable_gap=abs(syllables(name) - syllables(leader)),
        endings_differ=has_stressed_ending(name) != has_stressed_ending(leader),
        stress_differs=stressed_vowel(name) != stressed_vowel(leader),
    )


def group(stats: dict[str, NameStats], overrides: Overrides = Overrides()) -> dict[str, list[str]]:
    """Return leader -> members (leader first, then by total births), for families of 2 or more."""
    leader_of: dict[str, str] = {}
    for names in overrides.merge:
        for name in names:
            leader_of[name] = names[0]

    merged = set(leader_of)

    leaders_by_key: dict[str, list[str]] = defaultdict(list)
    # Most popular first, so a name is only ever compared with more popular leaders.
    for name in sorted(stats, key=lambda n: (-stats[n].total, n)):
        if name in overrides.exclude:
            continue
        if name not in leader_of:
            candidates = {leader for key in sound_keys(name) for leader in leaders_by_key[key]}
            matches = [compare(stats, name, c) for c in candidates if not overrides.apart(name, c, leader_of[c])]
            accepted = [m for m in matches if m.accepted]
            if accepted:
                best = max(accepted, key=lambda m: (m.score, m.leader))
                leader_of[name] = leader_of[best.leader]
            elif stats[name].total >= MIN_LEADER_BIRTHS:
                leader_of[name] = name
        # Names merged by hand can attract variants of their own, just like leaders.
        if leader_of.get(name) == name or name in merged:
            for key in sound_keys(name):
                leaders_by_key[key].append(name)

    families: dict[str, list[str]] = defaultdict(list)
    for name in sorted(leader_of, key=lambda n: (-stats[n].total, n)):
        families[leader_of[name]].append(name)
    return {
        leader: [leader] + [m for m in members if m != leader]
        for leader, members in families.items()
        if len(members) > 1
    }


def pairwise_scores(families: dict[str, list[str]], gold: dict) -> tuple[float, float, list[tuple[str, str]]]:
    """Precision, recall and the wrong pairs, against data/name_families_gold.toml.

    Only pairs the gold set has an opinion on count: both names are in its families, or the
    pair is listed as distinct.
    """
    gold_family = {name: i for i, fam in enumerate(gold["family"]) for name in fam["members"]}
    distinct = {frozenset(pair["names"]) for pair in gold["distinct"]}
    leader_of = {name: leader for leader, members in families.items() for name in members}
    right = missed = 0
    wrong = []
    for a, b in combinations(sorted(set(gold_family) | set().union(*distinct)), 2):
        if a in gold_family and b in gold_family:
            same = gold_family[a] == gold_family[b]
        elif frozenset((a, b)) in distinct:
            same = False
        else:
            continue
        grouped = a in leader_of and leader_of[a] == leader_of.get(b)
        if grouped and same:
            right += 1
        elif grouped:
            wrong.append((a, b))
        elif same:
            missed += 1
    return right / (right + len(wrong)), right / (right + missed), wrong


def describe_changes(old: dict[str, list[str]], new: dict[str, list[str]], limit: int = 20) -> list[str]:
    """One line per family whose members changed, for reviewing a data or rule change."""
    lines = []
    for leader in sorted(old.keys() | new.keys()):
        before, after = set(old.get(leader, [])), set(new.get(leader, []))
        if before != after:
            parts = [f"+{n}" for n in sorted(after - before)] + [f"-{n}" for n in sorted(before - after)]
            lines.append(f"  {leader}: {' '.join(parts)}")
    if len(lines) > limit:
        lines = lines[:limit] + [f"  ... and {len(lines) - limit} more"]
    return lines


def edit_distance(a: str, b: str) -> int:
    """Insertions, deletions, substitutions and swaps of neighbors needed to turn a into b."""
    before: list[int] = []
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        new = [i]
        for j, y in enumerate(b, 1):
            best = min(row[j] + 1, new[-1] + 1, row[j - 1] + (x != y))
            if i > 1 and j > 1 and x == b[j - 2] and a[i - 2] == y:
                best = min(best, before[j - 2] + 1)
            new.append(best)
        before, row = row, new
    return row[-1]
