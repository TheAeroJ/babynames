from babynames.build import build_series
from babynames.ingest import read_all
from babynames.stories import _letters, _sparks, _variety, _width, build_stories, letter_names
from babynames.trends import Trend


def read(write_years, files):
    return read_all(write_years(files))


def test_letters_count_babies_not_names(write_years):
    years = read(write_years, {2000: "Ann,F,30\nEva,F,10\nBen,M,5"})
    letters = _letters(years)
    assert letters["first"]["F"]["a"] == [750]
    assert letters["last"]["F"]["n"] == [750]
    assert letters["last"]["F"]["a"] == [250]
    assert letters["last"]["M"]["n"] == [1000]
    assert letters["length"]["F"] == [3.0]


def test_letter_names_keep_the_most_common_and_count_the_rest(write_years):
    nine = "\n".join(f"A{c},F,{20 - i}" for i, c in enumerate("bcdefghij"))
    years = read(write_years, {2000: nine + "\nBen,M,5", 2001: "Ab,F,7\nBen,M,5"})
    letter = letter_names(years)["first-a"]["F"]
    assert len(letter["top"][0]) == 8 and letter["top"][0][0] == ["Ab", 20]
    assert letter["names"] == [9, 1]
    assert letter["total"] == [sum(range(12, 21)), 7]
    assert letter_names(years)["last-n"]["M"]["top"] == [[["Ben", 5]], [["Ben", 5]]]


def test_variety_finds_how_many_names_cover_half(write_years):
    years = read(write_years, {2000: "Ann,F,40\nEva,F,30\nMia,F,20\nZoe,F,10\nBen,M,5"})
    variety = _variety(years)
    assert variety["half"] == {"F": [2], "M": [1]}
    assert variety["top10"]["F"] == [1000]


def test_sparks_share_one_scale():
    class S:
        def __init__(self, y0, counts):
            self.y0, self.counts = y0, counts

    totals = {"F": [100] * 6, "M": [50] * 6}
    sparks = _sparks({"F": S(2000, [10] * 6), "M": S(2003, [10] * 3)}, totals, 2000)
    assert sparks == {"F": [50, 50], "M": [0, 100]}  # the same count is a bigger share of fewer boys


def test_width_of_a_peak():
    assert _width([0, 1, 4, 10, 5, 4, 9]) == 2


def test_stories_use_one_spelling_per_family_and_know_which_way_names_switched(write_years):
    years = read(
        write_years,
        {
            2000: "Kim,F,10\nAnn,F,5\nAnne,F,5\nKim,M,90",
            2001: "Kim,F,90\nKim,M,10",
        },
    )
    series = build_series(years)
    curves = {name: [1.0, 1.0] for name in series}
    trends = {"Kim": Trend("flipped", 2001), "Ann": Trend("fad", 2000), "Anne": Trend("fad", 2000)}
    stories = build_stories(years, series, curves, trends, {"Ann": "Ann", "Anne": "Ann"})
    assert [row["name"] for row in stories["fads"]] == ["Ann"]
    assert (stories["flipped"]["toFemale"], stories["flipped"]["toMale"]) == (1, 0)
    assert stories["flipped"]["names"][0]["now"] == "F"
