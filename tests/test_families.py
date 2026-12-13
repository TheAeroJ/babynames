import tomllib

import pytest

from babynames.build import build_series
from babynames.families import (
    Overrides,
    describe_changes,
    edit_distance,
    group,
    load_overrides,
    name_stats,
    pairwise_scores,
)
from babynames.ingest import SEXES, read_all
from babynames.sounds import sound_keys, syllables

from .conftest import NAMES_DIR, REPO

MIN_PRECISION = 0.95  # decision D9


@pytest.mark.parametrize(
    "a, b",
    [("Catherine", "Kathryn"), ("Aiden", "Aidyn"), ("Sean", "Shawn"), ("Jackson", "Jaxon"), ("Geoffrey", "Jeffrey"),
     ("Kaitlyn", "Catelynn"), ("Mackenzie", "Mckenzie"), ("Hailey", "Haleigh"), ("Gauge", "Gage"), ("Xavier", "Zavier")],
)
def test_variants_share_a_sound(a, b):
    assert not sound_keys(a).isdisjoint(sound_keys(b))


@pytest.mark.parametrize(
    "a, b",
    [("Maria", "Mario"), ("Kate", "Katie"), ("Jan", "Jane"), ("Anna", "Hannah"), ("Christian", "Kristen"),
     ("Lena", "Leona"), ("Delilah", "Della")],
)
def test_look_alikes_do_not(a, b):
    assert sound_keys(a).isdisjoint(sound_keys(b))


def test_syllables():
    assert [syllables(n) for n in ("Kate", "Carol", "Katelyn", "Maria", "Anne")] == [1, 2, 2, 3, 1]


def test_edit_distance_counts_a_swap_once():
    assert edit_distance("micheal", "michael") == 1
    assert edit_distance("", "abc") == 3


def test_grouping_and_overrides(write_years):
    def rows(scale):
        f = {"Sarah": 900, "Sara": 600, "Zara": 500}
        m = {"Eric": 800, "Erik": 400}
        return "\n".join(f"{n},{s},{c * scale}" for s, d in (("F", f), ("M", m)) for n, c in d.items())

    years = read_all(write_years({2000: rows(1), 2001: rows(2)}))
    stats = name_stats(build_series(years), [sum(y.total(s) for s in SEXES) for y in years], 2000)
    assert group(stats) == {"Sarah": ["Sarah", "Sara"], "Eric": ["Eric", "Erik"]}
    assert group(stats, Overrides(split={frozenset(("Eric", "Erik"))})) == {"Sarah": ["Sarah", "Sara"]}
    assert group(stats, Overrides(exclude={"Sara"})) == {"Eric": ["Eric", "Erik"]}
    assert group(stats, Overrides(merge=[["Sarah", "Zara"]]))["Sarah"] == ["Sarah", "Sara", "Zara"]


def test_describe_changes():
    old = {"Eric": ["Eric", "Erik"], "Sarah": ["Sarah", "Sara"]}
    assert describe_changes(old, old) == []
    assert describe_changes(old, {"Eric": ["Eric", "Erick"], "Sarah": ["Sarah", "Sara"]}) == ["  Eric: +Erick -Erik"]


# --- against the real data ---


@pytest.fixture(scope="module")
def stats():
    years = read_all(NAMES_DIR)
    return name_stats(build_series(years), [sum(y.total(s) for s in SEXES) for y in years], years[0].year)


@pytest.fixture(scope="module")
def gold():
    with open(REPO / "data/name_families_gold.toml", "rb") as f:
        return tomllib.load(f)


def test_algorithm_alone_meets_the_precision_target(stats, gold):
    """Without the hand corrections, so they can't hide a rule that has gone wrong."""
    precision, recall, wrong = pairwise_scores(group(stats), gold)
    print(f"algorithm alone: precision {precision:.1%}, recall {recall:.1%}")
    assert precision >= MIN_PRECISION, wrong
    assert recall >= 0.8


def test_final_families_match_the_gold_set(stats, gold):
    overrides = load_overrides(REPO / "data/name_families.toml")
    precision, recall, wrong = pairwise_scores(group(stats, overrides), gold)
    assert wrong == []
    assert recall >= 0.98


def test_overrides_are_valid(stats):
    overrides = load_overrides(REPO / "data/name_families.toml")
    merged = [n for names in overrides.merge for n in names]
    assert len(merged) == len(set(merged)), "a name is in two merge lists"
    named = set(merged) | {n for pair in overrides.split for n in pair} | overrides.exclude
    assert sorted(named - stats.keys()) == []
    for names in overrides.merge:
        assert names[0] == max(names, key=lambda n: stats[n].total), f"{names[0]} isn't the most common of {names}"
        assert not any(overrides.apart(a, b) for a in names for b in names), f"{names} is both merged and split"
