"""Checks against the real names/ data. The full build takes a few seconds."""

import gzip
import json
import tomllib

import pytest

from babynames.build import shard_for
from babynames.build import build as run_build
from babynames.families import load_overrides
from babynames.ingest import SEXES, read_all
from babynames.quirks import load_quirks

from .conftest import NAMES_DIR, REPO

QUIRKS = REPO / "data/record_quirks.toml"
MAX_COMPRESSED_FETCH = 100_000  # docs/DESIGN.md §7


@pytest.fixture(scope="module")
def years():
    return read_all(NAMES_DIR)


@pytest.fixture(scope="module")
def out(years, tmp_path_factory):
    out = tmp_path_factory.mktemp("data")
    run_build(years, out, load_quirks(QUIRKS), load_overrides(REPO / "data/name_families.toml"))
    return out


def test_every_source_row_round_trips_through_the_shards(years, out):
    """Decode the shards the way the client will and rebuild every raw row."""
    meta = json.loads((out / "meta.json").read_text())
    keys = set(meta["shards"])
    cache: dict[str, dict] = {}
    decoded = set()
    for key in keys:
        cache[key] = json.loads((out / "names" / f"{key}.json").read_text())
        for name, by_sex in cache[key].items():
            assert shard_for(name, keys) == key, f"{name} is in the wrong shard"
            for sex, s in ((sex, by_sex[sex]) for sex in SEXES if sex in by_sex):
                assert len(s["c"]) == len(s["r"])
                for i, (count, rank) in enumerate(zip(s["c"], s["r"])):
                    assert (count == 0) == (rank == 0)
                    if count:
                        decoded.add((s["y0"] + i, name, sex, count, rank))

    source = {
        (yd.year, name, sex, count, rank)
        for yd in years
        for sex in SEXES
        for rank, (name, count) in enumerate(yd.ranked[sex], 1)
    }
    assert len(source) == 2_181_032
    assert decoded == source


def test_meta_totals_match_the_source(years, out):
    meta = json.loads((out / "meta.json").read_text())
    assert meta["years"] == [1880, 2025]
    for sex in SEXES:
        assert meta["totals"][sex] == [yd.total(sex) for yd in years]
    assert sum(meta["totals"]["F"]) + sum(meta["totals"]["M"]) == 375_362_447


def test_search_files_cover_every_name(years, out):
    meta = json.loads((out / "meta.json").read_text())
    names = set()
    for letter in meta["letters"]:
        rows = json.loads((out / "search" / f"{letter}.json").read_text())
        assert rows == sorted(rows), f"search/{letter}.json isn't alphabetical"
        names.update(r[0] for r in rows)
    assert names == {name for yd in years for sex in SEXES for name, _ in yd.ranked[sex]}
    top = json.loads((out / "search/top.json").read_text())
    assert len(top) == 10_000 and {r[0] for r in top} <= names


def test_year_name_files_match_the_source(years, out):
    for yd in years:
        for sex in SEXES:
            rows = json.loads((out / f"years/{yd.year}-{sex}.json").read_text())
            assert [(r[0], r[1]) for r in rows] == list(yd.ranked[sex])


def test_family_files_add_up(out):
    meta = json.loads((out / "meta.json").read_text())
    family_keys, name_keys = set(meta["familyShards"]), set(meta["shards"])

    def entry(folder, keys, name):
        return json.loads((out / folder / f"{shard_for(name, keys)}.json").read_text())[name]

    aiden = entry("families", family_keys, "Aiden")
    i = 2010 - aiden["M"]["y0"]
    expected = 0
    for member, female, male in aiden["members"]:
        data = entry("names", name_keys, member)
        assert data["fam"] == "Aiden"
        assert [sum(data.get(sex, {"c": []})["c"]) for sex in SEXES] == [female, male]
        if "M" in data and 0 <= 2010 - data["M"]["y0"] < len(data["M"]["c"]):
            expected += data["M"]["c"][2010 - data["M"]["y0"]]
    assert aiden["M"]["c"][i] == expected
    assert aiden["M"]["r"][i] == 1  # together, they beat every single spelling that year


def test_trends_and_similar_names(out):
    meta = json.loads((out / "meta.json").read_text())
    names = {}
    for key in meta["shards"]:
        names.update(json.loads((out / f"names/{key}.json").read_text()))

    expected = {
        "Elizabeth": "classic", "Victor": "steady", "Katina": "fad", "Jennifer": "era", "Gertrude": "vintage",
        "Laura": "past", "Hazel": "comeback", "Leslie": "flipped", "Jean": "vintage", "Khaleesi": "new",
        "Mateo": "rising", "Liam": "high", "Aiden": "falling", "Tameka": "gone",
    }  # fmt: skip
    assert {name: names[name]["trend"][0] for name in expected} == expected
    assert names["Katina"]["trend"][1] == 1972  # the spike itself, not its smoothed center

    assert "Heather" in names["Jennifer"]["sim"]
    for name, entry in names.items():
        similar = entry.get("sim", [])
        families = [names[other].get("fam", other) for other in similar]
        assert len(set(families)) == len(families), name
        assert entry.get("fam", name) not in families, name
    for name in ("Infant", "Unknown", "Christop"):  # record-keeping quirks, not names
        assert "trend" not in names[name] and "sim" not in names[name]


def test_discover_stories(out):
    stories = json.loads((out / "stories.json").read_text())
    listed = {key: [row["name"] for row in stories[key]] for key in ("fads", "comebacks", "unisex", "gone")}
    listed["flipped"] = [row["name"] for row in stories["flipped"]["names"]]
    assert all(len(set(names)) == 10 for names in listed.values()), listed
    assert {"Dewey", "Shirley"} <= set(listed["fads"])
    assert {"Emma", "Hazel"} <= set(listed["comebacks"])
    assert {"Leslie", "Taylor"} <= set(listed["flipped"])
    assert all(800 <= 2000 * f / (f + m) <= 1200 for row in stories["unisex"] for f, m in [row["latest"]])

    # The shift docs/DESIGN.md §2.2 describes: the top 10 boys' names went from 44% of boys to 8%.
    assert stories["variety"]["top10"]["M"][0] == 442 and stories["variety"]["top10"]["M"][-1] == 80
    boys_n = stories["letters"]["last"]["M"]["n"]
    assert boys_n.index(max(boys_n)) + 1880 == 2011 and max(boys_n) > 350

    names = json.loads((out / "letters/last-n.json").read_text())["M"]
    i = 2011 - 1880
    assert [name for name, _ in names["top"][i][:3]] == ["Mason", "Jayden", "Ethan"]
    assert names["names"][i] == 4824
    total = json.loads((out / "meta.json").read_text())["totals"]["M"][i]
    assert round(1000 * names["total"][i] / total) == boys_n[i]


def test_decade_clues(out):
    clues = json.loads((out / "games/decade.json").read_text())
    for sex in SEXES:
        assert len(clues[sex]) == 146
        assert all(len(set(names)) == 24 for names in clues[sex])
    strong = clues["F"][1950 - 1880][: clues["strong"]]
    assert "Linda" in strong and "Elizabeth" not in strong


def test_race_file(years, out):
    race = json.loads((out / "race.json").read_text())
    for sex in SEXES:
        assert len(race[sex]) == len(years)
        for yd, rows in zip(years, race[sex]):
            assert [tuple(row[:2]) for row in rows] == list(yd.ranked[sex][:15])
    # Ashley leapt into the 1983 list, so its 1982 count comes along.
    ashley = next(row for row in race["F"][1983 - 1880] if row[0] == "Ashley")
    assert ashley[2] == dict(years[1982 - 1880].ranked["F"])["Ashley"]
    assert all(len(row) == 2 for row in race["F"][0])


def test_known_values(out):
    y1880 = json.loads((out / "years/1880.json").read_text())
    assert y1880["top"]["F"][0] == ["Mary", 7065, None]
    assert y1880["top"]["M"][0][0] == "John"
    y2023 = json.loads((out / "years/2023.json").read_text())
    assert y2023["top"]["F"][0][:2] == ["Olivia", 15329]
    y2025 = json.loads((out / "years/2025.json").read_text())
    assert y2025["top"]["F"][0][:2] == ["Olivia", 13544]
    assert y2025["top"]["M"][0][:2] == ["Liam", 20818]


def test_movers_are_real_changes_not_noise(out):
    """In 1925, Billy's surge must beat rare names such as Eddy (26 to 47 births)."""
    y1925 = json.loads((out / "years/1925.json").read_text())
    climbers = [row[0] for row in y1925["climbers"]["M"]]
    assert climbers[0] == "Billy"
    assert "Eddy" not in climbers


def test_quirks_match_the_data(years):
    """Catch typos, and entries that a data refresh has made out of date."""
    quirks = load_quirks(QUIRKS)
    counts = {(yd.year, sex): dict(yd.ranked[sex]) for yd in years for sex in SEXES}
    known = {name for by_name in counts.values() for name in by_name}
    assert sorted(quirks.placeholders - known) == []
    for year, sex, name in quirks.truncated:
        here = counts[year, sex]
        around = max(counts[y, sex].get(name, 0) for y in (year - 2, year - 1, year + 1, year + 2))
        assert len(name) == 8 and here[name] >= 8 and here[name] >= 2 * around, name
        assert any(n.startswith(name) and n != name and c > here[name] for n, c in here.items()), name


def test_quirks_stay_out_of_the_movers(out):
    for year in (1989, 1990, 1991):
        y = json.loads((out / f"years/{year}.json").read_text())
        listed = {row[0] for key in ("climbers", "fallers", "debuts") for sex in SEXES for row in y[key][sex]}
        assert not listed & {"Christop", "Elizabet", "Stephani", "Alexande", "Infant", "Male", "Unnamed"}


def test_every_file_fits_the_fetch_budget(out):
    for path in out.rglob("*.json"):
        size = len(gzip.compress(path.read_bytes(), compresslevel=9))
        assert size <= MAX_COMPRESSED_FETCH, f"{path.relative_to(out)} is {size:,} bytes gzipped"


# --- the name-family gold set (data/name_families_gold.toml) ---


@pytest.fixture(scope="module")
def gold():
    with open(REPO / "data/name_families_gold.toml", "rb") as f:
        return tomllib.load(f)


def test_gold_set_names_exist_in_the_data(gold, years):
    known = {name for yd in years for sex in SEXES for name, _ in yd.ranked[sex]}
    named = [n for fam in gold["family"] for n in fam["members"]]
    named += [n for pair in gold["distinct"] for n in pair["names"]]
    assert sorted(set(named) - known) == []


def test_gold_set_is_consistent(gold):
    family_of: dict[str, int] = {}
    for i, fam in enumerate(gold["family"]):
        assert len(fam["members"]) >= 2, fam
        assert fam["confidence"] in ("sure", "review"), fam
        for name in fam["members"]:
            assert name not in family_of, f"{name} is in two families"
            family_of[name] = i
    for pair in gold["distinct"]:
        a, b = pair["names"]
        assert a != b
        both = family_of.get(a), family_of.get(b)
        assert None in both or both[0] != both[1], f"{a}/{b} is marked distinct but shares a family"
