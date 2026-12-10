from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parent.parent
NAMES_DIR = REPO / "names"


@pytest.fixture
def write_years(tmp_path):
    """Write small yobYYYY.txt files: write_years({1990: "Ann,F,10\\nBob,M,7"})."""

    def write(files: dict[int, str]) -> Path:
        d = tmp_path / "names"
        d.mkdir(exist_ok=True)
        for year, text in files.items():
            (d / f"yob{year}.txt").write_text(text.strip() + "\n", encoding="ascii")
        return d

    return write
