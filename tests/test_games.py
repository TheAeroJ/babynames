from babynames.build import build_series
from babynames.games import STRONG_CLUES, decade_clues
from babynames.ingest import read_all
from babynames.quirks import Quirks


def test_names_that_belong_to_the_year_come_first(write_years):
    # Ann is always about; Zoe appears only around 1990.
    files = {y: "Ann,F,500\nBea,F,400\n" + ("Zoe,F,100\n" if 1985 <= y <= 1995 else "") + "Sam,M,9" for y in range(1950, 2021)}
    years = read_all(write_years(files | {1990: "Ann,F,500\nBea,F,400\nZoe,F,100\nUnknown,F,50\nSam,M,9"}))
    clues = decade_clues(years, build_series(years), {"Bea": "Ann"}, Quirks(placeholders=frozenset({"Unknown"})))
    assert clues["F"][1990 - 1950] == ["Zoe", "Ann"]  # Bea is a spelling of Ann; Unknown isn't a name
    assert clues["M"][0] == ["Sam"]
    assert clues["strong"] == STRONG_CLUES
