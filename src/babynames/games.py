"""Name pools for the games (docs/DESIGN.md §5.6)."""

from .ingest import SEXES, YearData
from .quirks import Quirks

CLUE_TOP_N = 100  # only names this popular that year, so players have a chance of knowing them
CLUE_WINDOW = 7  # years either side
STRONG_CLUES = 12  # per year and sex
WEAK_CLUES = 12


def decade_clues(
    years: list[YearData], series: dict[str, dict], leader_of: dict[str, str], quirks: Quirks = Quirks()
) -> dict:
    """Clues for Guess the Decade: for each year and sex, the names that point to it best.

    A name is a good clue if most of its popularity, over all years, falls close to this one:
    Linda says 1950, while James could be any time. Each list holds STRONG_CLUES names that
    point to the year best, then WEAK_CLUES names spread evenly over the rest of the top 100.
    """
    totals = {sex: [yd.total(sex) for yd in years] for sex in SEXES}
    out: dict = {"strong": STRONG_CLUES, "years": [years[0].year, years[-1].year], "F": [], "M": []}
    for sex in SEXES:
        curves: dict[str, list[float]] = {}
        for i, yd in enumerate(years):
            scored = []
            seen = set()
            for name, _ in yd.ranked[sex][:CLUE_TOP_N]:
                family = leader_of.get(name, name)
                if family in seen or name in quirks.placeholders:
                    continue
                seen.add(family)  # ranked order, so this keeps the most common spelling
                if name not in curves:
                    s = series[name][sex]
                    curve = curves[name] = [0.0] * len(years)
                    for k, count in enumerate(s.counts, s.y0 - years[0].year):
                        curve[k] = count / totals[sex][k]
                curve = curves[name]
                near = sum(curve[max(0, i - CLUE_WINDOW) : i + CLUE_WINDOW + 1])
                scored.append((near / sum(curve), name))
            scored.sort(key=lambda row: (-row[0], row[1]))
            names = [name for _, name in scored]
            rest = names[STRONG_CLUES:]
            step = max(1, len(rest) // WEAK_CLUES)
            out[sex].append(names[:STRONG_CLUES] + rest[::step][:WEAK_CLUES])
    return out
