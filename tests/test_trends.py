"""Trend labels and similar names, on made-up curves. Real names are in test_full_dataset.py."""

import math

import pytest

from babynames.build import Series
from babynames.trends import describe, popularity, shape, similar_names

FIRST, LAST = 1880, 2025
N = LAST - FIRST + 1
TOTALS = {"F": [1_000_000] * N, "M": [1_000_000] * N}  # so a count is also a rate per million


def series(level, rank=500):
    """A Series with ``level(year)`` babies a year."""
    counts = [round(level(year)) for year in range(FIRST, LAST + 1)]
    start = next(i for i, c in enumerate(counts) if c)
    end = max(i for i, c in enumerate(counts) if c) + 1
    return Series(FIRST + start, counts[start:end], [rank if c else 0 for c in counts[start:end]])


def bump(center, width, height=1000):
    return lambda year: height * math.exp(-(((year - center) / width) ** 2))


def label(**by_sex):
    trend = describe(by_sex, popularity(by_sex, TOTALS, FIRST), FIRST)
    return trend and (trend.kind, trend.year)


@pytest.mark.parametrize(
    "level, expected",
    [
        (lambda y: 500, ("steady", 1965)),
        (lambda y: bump(1975, 4)(y) + 8, ("fad", 1975)),
        (lambda y: bump(1975, 20)(y) + 8, ("era", 1975)),
        (lambda y: bump(1905, 20)(y) + 8, ("vintage", 1905)),
        (lambda y: bump(1905, 20)(y) + bump(1975, 20, 600)(y) + 8, ("past", 1905)),
        (lambda y: bump(1900, 20)(y) + bump(2025, 15)(y) + 8, ("comeback", None)),
        (bump(1920, 15), ("gone", None)),
        (lambda y: 0 if y < 2000 else 20 * (y - 1999), ("new", 2000)),
        (lambda y: 20 if y < 2010 else 20 + 10 * (y - 2010), ("rising", 2015)),
        (lambda y: 100 if y < 1990 else 300 if y < 2017 else 120, ("falling", None)),
        (lambda y: 6, None),  # too rare to say
    ],
)
def test_labels(level, expected):
    got = label(F=series(level))
    if expected is None:
        assert got is None
        return
    kind, year = expected
    assert got[0] == kind
    assert year is None or abs(got[1] - year) <= 1


def test_classic_needs_a_high_rank_every_year():
    assert label(M=series(lambda y: 500, rank=50)) == ("classic", 1880)
    s = series(lambda y: 500, rank=50)
    s.ranks[-30] = 201
    assert label(M=s)[0] == "steady"


def test_flipped_reports_the_year_the_majority_changed():
    boys = series(lambda y: 400 if y < 1950 else 50)
    girls = series(lambda y: 50 if y < 1950 else 400)
    assert label(M=boys, F=girls) == ("flipped", 1950)


def test_a_late_trickle_is_not_a_flip():
    """Jean: hugely common for women, then a handful of men once it had gone out of style."""
    girls = series(lambda y: 5000 if y < 1980 else 5)
    boys = series(lambda y: 50)
    assert label(F=girls, M=boys)[0] != "flipped"


def test_similar_names():
    def entry(sex="F", **kw):
        return {sex: series(bump(**kw))}

    names = {
        "Ann": entry(center=1950, width=15),
        "Anne": entry(center=1950, width=15),  # Ann's own variant
        "Sue": entry(center=1951, width=15),
        "Sioux": entry(center=1951, width=15),  # a variant of another suggestion
        "Bob": entry("M", center=1950, width=15),
        "Zoe": entry(center=2010, width=15),
        "Rare": entry(center=1950, width=15, height=50),  # gets a list, but isn't suggested
    }
    shapes = {n: shape(s, popularity(s, TOTALS, FIRST)) for n, s in names.items()}
    similar = similar_names(shapes, {"Ann": "Ann", "Anne": "Ann", "Sue": "Sue", "Sioux": "Sue"})
    assert similar["Ann"] == ["Sue"]
    assert similar["Anne"] == ["Sue"]
    assert similar["Rare"] == ["Ann", "Sue"]
    assert "Bob" not in similar
