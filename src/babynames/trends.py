"""Describe each name's history in a word, and find names whose histories look alike.

Both work on a name's *popularity curve*: babies per million births of the same sex, added
up over the two sexes. Adding the two rates, rather than dividing all babies by all births,
matters before 1937, when far more women than men are in the records.
"""

import heapq
import math
from dataclasses import dataclass

from .ingest import SEXES

# --- trend labels ---

MIN_TREND_BIRTHS = 1000  # below this, the curve is too bumpy to label
MIN_NOW = 10.0  # per million; a name this rare today can't be "rising" or "new"
MIN_PEAK = 25.0  # per million; a name that was never this common can't be a "fad"
SMOOTH = 2  # years either side
RECENT = 10  # "rising" and "falling" compare today with this many years ago
MIN_ERA_BIRTHS = 1000
CLASSIC_YEARS = 100
CLASSIC_RANK = 200
STEADY_YEARS = 60


@dataclass(frozen=True, slots=True)
class Trend:
    """A label, and the year it hinges on (its meaning depends on the label)."""

    kind: str
    year: int

    def to_json(self) -> list:
        return [self.kind, self.year]


def popularity(by_sex: dict, totals: dict[str, list[int]], first_year: int) -> list[float]:
    """Babies per million births for every year in the data. ``by_sex`` is from build_series."""
    curve = [0.0] * len(totals[SEXES[0]])
    for sex, s in by_sex.items():
        for i, count in enumerate(s.counts, s.y0 - first_year):
            curve[i] += count * 1_000_000 / totals[sex][i]
    return curve


def smooth(values: list[float], window: int = SMOOTH) -> list[float]:
    """Moving average over ``window`` years either side, or as many as there are."""
    out = []
    for i in range(len(values)):
        near = values[max(0, i - window) : i + window + 1]
        out.append(sum(near) / len(near))
    return out


def sex_flip(by_sex: dict, first_year: int, n_years: int) -> int | None:
    """The year a name went from mostly one sex to mostly the other, or None.

    Looks for the split that best separates a mostly-female era from a mostly-male one. Each
    era needs a two-thirds majority and enough babies: 5% of the name's total, or for the earlier
    era just MIN_ERA_BIRTHS (Ashley was a rare male name before it was a hugely common female one).
    """
    if len(by_sex) < 2:
        return None
    counts = {sex: [0] * n_years for sex in SEXES}
    for sex, s in by_sex.items():
        counts[sex][s.y0 - first_year : s.y0 - first_year + len(s.counts)] = s.counts
    all_f, all_m = sum(counts["F"]), sum(counts["M"])
    total = all_f + all_m
    enough = min(MIN_ERA_BIRTHS, 0.05 * total)
    best, split, to_female = 0.0, None, False
    f = m = 0
    for i in range(n_years - 1):
        f += counts["F"][i]
        m += counts["M"][i]
        if f + m < enough or total - f - m < 0.05 * total:
            continue
        before, after = f / (f + m), (all_f - f) / (total - f - m)
        if min(before, after) <= 1 / 3 and max(before, after) >= 2 / 3 and abs(after - before) > best:
            best, split, to_female = abs(after - before), i + 1, after > before
    if split is None:
        return None
    # The best split can fall a few years from the moment the majority changed. Report that moment.
    gap = [x - y for x, y in zip(smooth(counts["F"]), smooth(counts["M"]))]
    crossings = [
        i for i in range(1, n_years) if (gap[i] > 0) == to_female and gap[i] != 0 and (gap[i - 1] > 0) != to_female
    ]
    return first_year + min(crossings, key=lambda i: abs(i - split), default=split)


def describe(by_sex: dict, curve: list[float], first_year: int) -> Trend | None:
    """The label that best sums up a name's history, or None if it's too rare to say."""
    if sum(s.total for s in by_sex.values()) < MIN_TREND_BIRTHS:
        return None
    n = len(curve)
    last_year = first_year + n - 1
    p = smooth(curve)
    peak = max(range(n), key=p.__getitem__)
    top, now = p[peak], p[-1]
    # Smoothing shifts a sharp peak by a year or two, so name the real high point nearby.
    peak_year = first_year + max(range(max(0, peak - SMOOTH), min(n, peak + SMOOTH + 1)), key=curve.__getitem__)
    ago = p[max(0, n - 1 - RECENT)]

    if flipped := sex_flip(by_sex, first_year, n):
        return Trend("flipped", flipped)

    # Near the top of the list every single year for a century.
    main = max(by_sex.values(), key=lambda s: s.total)
    ranks = main.ranks[-CLASSIC_YEARS:]
    if (
        main.y0 + len(main.ranks) - 1 == last_year
        and len(ranks) == CLASSIC_YEARS
        and all(0 < r <= CLASSIC_RANK for r in ranks)
    ):
        return Trend("classic", main.y0)

    last_listed = max(s.y0 + len(s.counts) - 1 for s in by_sex.values())
    if last_listed <= last_year - RECENT:
        return Trend("gone", last_listed)

    # Popular, then scarce, then popular again and still close to its new high.
    if now >= MIN_NOW:
        low = min(range(n // 4, n), key=p.__getitem__)
        early = max(p[: low + 1])
        if (
            low - p.index(early) >= 20
            and early >= max(MIN_PEAK, top / 5)
            and p[low] <= early / 3
            and now >= max(3 * p[low], early / 4, max(p[low:]) / 2)
        ):
            return Trend("comeback", first_year + low)

    # The years around the peak when the name was at least half as popular.
    start = end = peak
    while start > 0 and p[start - 1] >= top / 2:
        start -= 1
    while end < n - 1 and p[end + 1] >= top / 2:
        end += 1
    if top >= MIN_PEAK and min(p[: peak + 1]) <= top / 4 and end - start + 1 <= 12 and now <= top / 4:
        return Trend("fad", peak_year)

    first = min(s.y0 for s in by_sex.values())
    if first >= last_year - 40 and now >= max(MIN_NOW, top / 2):
        return Trend("new", first)
    if now >= MIN_NOW and now >= 1.5 * ago:
        return Trend("rising", last_year - RECENT)
    if now <= top / 4:
        if peak_year <= 1940:
            # Laura peaked in 1880, but was nearly as common in the 1960s: that isn't vintage.
            since = max(p[1960 - first_year :], default=0) if first_year < 1960 else top
            return Trend("vintage" if since <= top / 3 else "past", peak_year)
        return Trend("era", peak_year)
    if now <= ago / 1.5:
        return Trend("falling", peak_year)
    if first <= last_year - STEADY_YEARS:
        span = p[-STEADY_YEARS:]
        if min(span) > 0 and max(span) <= 3 * min(span):
            return Trend("steady", last_year - STEADY_YEARS)
    return Trend("high" if now >= 0.7 * top else "past", peak_year)


# --- similar histories ---

MIN_SIMILAR_BIRTHS = MIN_TREND_BIRTHS  # for a name to get a list
MIN_SUGGESTED_BIRTHS = 5000  # to appear in one: common enough that people know the name
MIN_LIKENESS = 0.95  # 0 to 1
SIMILAR_N = 8
FAME_BONUS = 0.01  # per tenfold increase in births, so near-ties go to the better-known name
MAX_MEDIAN_GAP = 10  # years; a quick test that skips most pairs
BIN = 3  # years compared at a time, to even out bumps and save work


@dataclass(slots=True)
class Shape:
    """A popularity curve's shape, whatever its height."""

    total: int
    female: bool
    median: int  # the index of the year by which half the curve's area has passed
    bins: list[float]


def shape(by_sex: dict, curve: list[float]) -> Shape:
    # Scaled so the squares add up to 1. The dot product of two of these is then their
    # likeness: 1 for identical shapes, 0 for names that were never in use at the same time.
    area = sum(curve)
    bins = [math.sqrt(sum(curve[i : i + BIN]) / area) for i in range(0, len(curve), BIN)]
    half, median = area / 2, 0
    while (half := half - curve[median]) > 0:
        median += 1
    totals = {sex: s.total for sex, s in by_sex.items()}
    return Shape(sum(totals.values()), totals.get("F", 0) * 2 >= sum(totals.values()), median, bins)


def similar_names(shapes: dict[str, Shape], leader_of: dict[str, str]) -> dict[str, list[str]]:
    """Up to SIMILAR_N names whose popularity rose and fell most like each name's, best first.

    A name's own spelling variants are left out (decision D10), and only the most common
    spelling of any other family can appear. Suggestions are names for the same sex.
    """
    by_group: dict[tuple[bool, int], list[tuple[str, float, list[float]]]] = {}
    for name, s in sorted(shapes.items()):
        if s.total >= MIN_SUGGESTED_BIRTHS and leader_of.get(name, name) == name:
            bonus = FAME_BONUS * math.log10(s.total / MIN_SUGGESTED_BIRTHS)
            by_group.setdefault((s.female, s.median), []).append((name, bonus, s.bins))
    out = {}
    for name, s in shapes.items():
        if s.total < MIN_SIMILAR_BIRTHS:
            continue
        family = leader_of.get(name, name)
        scored = [
            (-likeness - bonus, other)
            for median in range(s.median - MAX_MEDIAN_GAP, s.median + MAX_MEDIAN_GAP + 1)
            for other, bonus, bins in by_group.get((s.female, median), ())
            if other != family and (likeness := math.sumprod(s.bins, bins)) >= MIN_LIKENESS
        ]
        if scored:
            out[name] = [other for _, other in heapq.nsmallest(SIMILAR_N, scored)]
    return out
