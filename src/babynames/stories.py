"""The stories on the Discover page (docs/DESIGN.md §5.5), all found by rules, not picked by hand."""

import math

from .ingest import SEXES, YearData
from .trends import Trend, smooth

NAMES_PER_STORY = 10
SPARK_YEARS = 3  # years per point in the small charts
UNISEX_MIN_BIRTHS = 1000  # in the latest year
UNISEX_RANGE = (0.4, 0.6)  # share of girls
TOP_PER_LETTER = 8
LETTERS = "abcdefghijklmnopqrstuvwxyz"


def build_stories(
    years: list[YearData],
    series: dict[str, dict],
    curves: dict[str, list[float]],
    trends: dict[str, Trend],
    leader_of: dict[str, str],
) -> dict:
    """Everything the Discover page shows. ``curves`` and ``trends`` are from trends.py, by name."""
    first_year, last_year = years[0].year, years[-1].year
    totals = {sex: [yd.total(sex) for yd in years] for sex in SEXES}
    # One spelling per family, so a story isn't five versions of the same name.
    names = [n for n in trends if leader_of.get(n, n) == n]

    def having(kind: str) -> list[str]:
        return [n for n in names if trends[n].kind == kind]

    def rows(ranked: list[str]) -> list[dict]:
        return [
            {"name": n, "year": trends[n].year, **_sparks(series[n], totals, first_year)}
            for n in ranked[:NAMES_PER_STORY]
        ]

    def era_births(name: str) -> tuple[int, int, int, int]:
        """Girls and boys before the name switched, then girls and boys since."""
        out = [0, 0, 0, 0]
        for k, sex in enumerate(SEXES):
            s = series[name].get(sex)
            for year, count in enumerate(s.counts, s.y0) if s else ():
                out[k + 2 * (year >= trends[name].year)] += count
        return tuple(out)

    def comeback_score(name: str) -> float:
        """How popular it is at both ends, times how deep the dip was between them."""
        p = smooth(curves[name])
        low = trends[name].year - first_year
        ends = min(max(p[: low + 1]), p[-1])
        return ends * math.log(ends / (p[low] + 1))

    eras = {n: era_births(n) for n in having("flipped")}
    now = {n: "F" if f1 * (f0 + m0) > f0 * (f1 + m1) else "M" for n, (f0, m0, f1, m1) in eras.items()}
    flipped = rows(sorted(eras, key=lambda n: (-min(sum(eras[n][:2]), sum(eras[n][2:])), n)))
    old_peak = {n: max(curves[n]) for n in having("gone") if curves[n].index(max(curves[n])) <= 1920 - first_year}

    latest = {sex: dict(years[-1].ranked[sex]) for sex in SEXES}
    unisex = {}
    for n in names:
        f, m = (latest[sex].get(n, 0) for sex in SEXES)
        if f + m >= UNISEX_MIN_BIRTHS and UNISEX_RANGE[0] <= f / (f + m) <= UNISEX_RANGE[1]:
            unisex[n] = (f, m)
    unisex_rows = [
        {"name": n, "latest": list(unisex[n]), **_sparks(series[n], totals, first_year)}
        for n in sorted(unisex, key=lambda n: (abs(unisex[n][0] / sum(unisex[n]) - 0.5), n))[:NAMES_PER_STORY]
    ]

    return {
        "years": [first_year, last_year],
        "sparkYears": SPARK_YEARS,
        "variety": _variety(years),
        "letters": _letters(years),
        # Tall and narrow spikes first.
        "fads": rows(sorted(having("fad"), key=lambda n: (-max(curves[n]) / _width(curves[n]) ** 2, n))),
        "comebacks": rows(sorted(having("comeback"), key=lambda n: (-comeback_score(n), n))),
        # Most babies in the smaller era first: names that were really used both ways.
        "flipped": {
            "toFemale": sum(sex == "F" for sex in now.values()),
            "toMale": sum(sex == "M" for sex in now.values()),
            "names": [{**row, "now": now[row["name"]]} for row in flipped],
        },
        "unisex": unisex_rows,
        "gone": rows(sorted(old_peak, key=lambda n: (-old_peak[n], n))),
    }


def _width(curve: list[float]) -> int:
    """How many years in a row, around its peak, a name was at least half as popular as at the peak."""
    peak = curve.index(max(curve))
    start = end = peak
    while start > 0 and curve[start - 1] >= curve[peak] / 2:
        start -= 1
    while end < len(curve) - 1 and curve[end + 1] >= curve[peak] / 2:
        end += 1
    return end - start + 1


def _sparks(by_sex: dict, totals: dict[str, list[int]], first_year: int) -> dict[str, list[int]]:
    """A coarse popularity curve per sex, from 0 to 100, where 100 is the name's highest point."""
    n = len(totals[SEXES[0]])
    points = {}
    for sex, s in by_sex.items():
        rate = [0.0] * n
        for i, count in enumerate(s.counts, s.y0 - first_year):
            rate[i] = count / totals[sex][i]
        bins = [rate[i : i + SPARK_YEARS] for i in range(0, n, SPARK_YEARS)]
        points[sex] = [sum(b) / len(b) for b in bins]
    top = max(max(p) for p in points.values())
    return {sex: [round(100 * v / top) for v in p] for sex, p in points.items()}


def _variety(years: list[YearData]) -> dict:
    """By sex and year: babies per 1,000 given a top-10 or top-100 name, and how many names cover half."""
    out: dict = {"top10": {}, "top100": {}, "half": {}}
    for sex in SEXES:
        for n in (10, 100):
            out[f"top{n}"][sex] = [
                round(1000 * sum(count for _, count in yd.ranked[sex][:n]) / yd.total(sex)) for yd in years
            ]
        out["half"][sex] = []
        for yd in years:
            left, names = yd.total(sex) / 2, 0
            for _, count in yd.ranked[sex]:
                if left <= 0:
                    break
                left -= count
                names += 1
            out["half"][sex].append(names)
    return out


def _letters(years: list[YearData]) -> dict:
    """By sex and letter: babies per 1,000 each year whose name starts, or ends, with it."""
    out: dict = {"first": {}, "last": {}, "length": {}}
    for sex in SEXES:
        shares = {end: {letter: [] for letter in LETTERS} for end in ("first", "last")}
        lengths = []
        for yd in years:
            counts = {end: dict.fromkeys(LETTERS, 0) for end in shares}
            characters = 0
            for name, count in yd.ranked[sex]:
                counts["first"][name[0].lower()] += count
                counts["last"][name[-1]] += count
                characters += count * len(name)
            total = yd.total(sex)
            for end in shares:
                for letter in LETTERS:
                    shares[end][letter].append(round(1000 * counts[end][letter] / total))
            lengths.append(round(characters / total, 2))
        for end in shares:
            out[end][sex] = shares[end]
        out["length"][sex] = lengths  # average letters per baby's name
    return out


def letter_names(years: list[YearData]) -> dict[str, dict]:
    """The names behind each letter's share, as "first-a" ... "last-z" -> sex -> lists by year.

    ``top`` holds the year's most common names with the letter, as ``[name, count]``;
    ``names`` and ``total`` count all of that year's names with it, and their babies.
    """
    out = {
        f"{end}-{letter}": {sex: {"top": [], "names": [], "total": []} for sex in SEXES}
        for end in ("first", "last")
        for letter in LETTERS
    }
    for yd in years:
        for sex in SEXES:
            found: dict[str, list] = {key: [] for key in out}
            for name, count in yd.ranked[sex]:  # most common first
                found[f"first-{name[0].lower()}"].append([name, count])
                found[f"last-{name[-1]}"].append([name, count])
            for key, rows in found.items():
                entry = out[key][sex]
                entry["top"].append(rows[:TOP_PER_LETTER])
                entry["names"].append(len(rows))
                entry["total"].append(sum(count for _, count in rows))
    return out
