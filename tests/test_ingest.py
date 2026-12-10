import pytest

from babynames.ingest import DataError, read_all

GOOD = """
Ann,F,10
Bea,F,10
Cy,F,6
Bob,M,7
"""


def test_reads_rows_in_rank_order(write_years):
    [yd] = read_all(write_years({1990: GOOD}))
    assert yd.year == 1990
    assert yd.ranked["F"] == (("Ann", 10), ("Bea", 10), ("Cy", 6))
    assert yd.ranked["M"] == (("Bob", 7),)
    assert yd.total("F") == 26


def test_accepts_crlf_line_endings(write_years):
    d = write_years({1990: "x"})
    (d / "yob1990.txt").write_bytes(b"Ann,F,10\r\nBob,M,7\r\n")
    [yd] = read_all(d)
    assert yd.ranked["F"] == (("Ann", 10),)


@pytest.mark.parametrize(
    ("text", "message"),
    [
        ("Ann,F,10\nBob,M,4", "below the floor"),
        ("Ann,F,10\nBob,X,7", "unexpected sex"),
        ("ann,F,10\nBob,M,7", "unexpected name"),
        ("Ann-Marie,F,10\nBob,M,7", "unexpected name"),
        ("Ann,F,10,1\nBob,M,7", "expected name,sex,count"),
        ("Ann,F,ten\nBob,M,7", "not a number"),
        ("Ann,F,6\nBea,F,10\nBob,M,7", "not sorted"),
        ("Bea,F,10\nAnn,F,10\nBob,M,7", "not sorted"),  # ties must be alphabetical
        ("Ann,F,10\nAnn,F,10\nBob,M,7", "not sorted"),
        ("Bob,M,7\nAnn,F,10", "F row after M rows"),
        ("Ann,F,10", "no M rows"),
        ("Ann,F,10\n\nBob,M,7", "blank line"),
    ],
)
def test_rejects_malformed_files(write_years, text, message):
    with pytest.raises(DataError, match=message):
        read_all(write_years({1990: text}))


def test_rejects_gaps_between_years(write_years):
    with pytest.raises(DataError, match=r"missing years: \[1991\]"):
        read_all(write_years({1990: GOOD, 1992: GOOD}))


def test_rejects_empty_directory(tmp_path):
    with pytest.raises(DataError, match="no yobYYYY.txt"):
        read_all(tmp_path)
