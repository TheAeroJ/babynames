import json

import pytest

from babynames.build import build, build_series, change_score, plan_shards, shard_for
from babynames.ingest import read_all
from babynames.quirks import Quirks

YEARS = {
    2000: "Ann,F,30\nCleo,F,20\nZoe,F,10\nAl,M,9\nAnn,M,5",
    2001: "Cleo,F,40\nAnn,F,25\nAl,M,9",
    2002: "Cleo,F,50\nAnn,F,20\nZoe,F,6\nNia,F,5\nAl,M,9",
}


@pytest.fixture
def years(write_years):
    return read_all(write_years(YEARS))


def test_series_are_dense_with_zero_gaps(years):
    s = build_series(years)
    assert s["Zoe"]["F"].y0 == 2000
    assert s["Zoe"]["F"].counts == [10, 0, 6]
    assert s["Zoe"]["F"].ranks == [3, 0, 3]
    assert s["Nia"]["F"].y0 == 2002
    assert s["Ann"]["M"].counts == [5]  # ends when the name disappears
    assert s["Ann"]["F"].ranks == [1, 2, 2]


def test_plan_shards_splits_large_groups_by_next_letter():
    sizes = {"maa": 50, "mab": 50, "ma": 10, "mo": 10, "mabel": 40}
    plan = plan_shards(sizes, max_bytes=100)
    assert plan == {"ma": ["ma"], "maa": ["maa"], "mab": ["mab", "mabel"], "mo": ["mo"]}
    keys = set(plan)
    for name, key in [("Ma", "ma"), ("Mabel", "mab"), ("Maa", "maa"), ("Mo", "mo")]:
        assert shard_for(name, keys) == key


def test_plan_shards_keeps_an_oversized_name_alone():
    plan = plan_shards({"ab": 500, "abc": 500}, max_bytes=100)
    assert plan == {"ab": ["ab"], "abc": ["abc"]}


def test_build_writes_expected_files(years, tmp_path):
    out = tmp_path / "out"
    build(years, out)
    meta = json.loads((out / "meta.json").read_text())
    assert meta["years"] == [2000, 2002]
    assert meta["totals"]["F"] == [60, 65, 81]
    assert meta["distinct"]["M"] == [2, 1, 1]
    assert meta["letters"] == ["a", "c", "n", "z"]

    assert json.loads((out / "search/a.json").read_text()) == [["Al", 0, 27], ["Ann", 75, 5]]

    y2001 = json.loads((out / "years/2001.json").read_text())
    assert y2001["top"]["F"] == [["Cleo", 40, 2], ["Ann", 25, 1]]
    assert y2001["climbers"]["F"] == [["Cleo", 40, 20]]
    assert y2001["fallers"]["F"] == [["Ann", 25, 30]]

    y2002 = json.loads((out / "years/2002.json").read_text())
    assert y2002["debuts"]["F"] == [["Nia", 5]]  # Zoe returns but isn't a debut
    assert json.loads((out / "years/2000.json").read_text())["climbers"]["F"] is None


def test_quirks_are_left_out_of_the_year_lists_only(years, tmp_path):
    out = tmp_path / "out"
    quirks = Quirks(placeholders=frozenset({"Nia"}), truncated=frozenset({(2000, "F", "Cleo")}))
    build(years, out, quirks)
    y2001 = json.loads((out / "years/2001.json").read_text())
    assert y2001["climbers"]["F"] == []  # compared with 2000, when Cleo was cut off
    assert y2001["top"]["F"][0] == ["Cleo", 40, 2]  # the rankings still match the source
    y2002 = json.loads((out / "years/2002.json").read_text())
    assert [row[0] for row in y2002["climbers"]["F"]] == ["Cleo"]  # 2001 and 2002 are unaffected
    assert y2002["debuts"]["F"] == []  # Nia
    assert "Nia" in json.loads((out / "names/ni.json").read_text())


def test_change_score_balances_rare_and_common_names():
    million = 1_000_000
    surge = change_score(900, million, 300, million)
    # A rare name gaining a few births scores low, even though it also tripled.
    assert surge > 3 * change_score(15, million, 5, million)
    # So does a very common name that barely moved, even though it gained more births.
    assert surge > 3 * change_score(20_700, million, 20_000, million)
    # Falls mirror rises.
    assert change_score(300, million, 900, million) == -surge


def test_change_score_ignores_growth_in_total_births():
    assert change_score(200, 2_000_000, 100, 1_000_000) == 0
    assert change_score(110, 2_000_000, 100, 1_000_000) < 0  # more babies, smaller share


def test_year_name_files_list_every_name(years, tmp_path, monkeypatch):
    monkeypatch.setattr("babynames.build.MOVERS_MAX_RANK", 3)
    out = tmp_path / "out"
    build(years, out)
    f2002 = json.loads((out / "years/2002-F.json").read_text())
    # Previous ranks stop after MOVERS_MAX_RANK; Zoe wasn't listed in 2001.
    assert f2002 == [["Cleo", 50, 1], ["Ann", 20, 2], ["Zoe", 6, None], ["Nia", 5]]
    assert json.loads((out / "years/2000-M.json").read_text()) == [["Al", 9, None], ["Ann", 5, None]]


def test_version_is_stable_across_builds(years, tmp_path):
    assert build(years, tmp_path / "a").version == build(years, tmp_path / "b").version


def test_build_refuses_to_clear_a_foreign_directory(years, tmp_path):
    (tmp_path / "important.txt").write_text("keep me")
    with pytest.raises(SystemExit, match="refusing"):
        build(years, tmp_path)
    assert (tmp_path / "important.txt").exists()


def test_rebuild_removes_stale_shards(years, tmp_path):
    out = tmp_path / "out"
    build(years, out)
    (out / "names" / "stale.json").write_text("{}")
    build(years, out)
    assert not (out / "names" / "stale.json").exists()
