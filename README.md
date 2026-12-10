# Baby Names Explorer

A fast, lightweight web app for exploring 144 years (1880–2023) of U.S. baby-name data from the Social Security Administration. See [docs/DESIGN.md](docs/DESIGN.md) for the requirements and design.

## Layout

| Path | What it is |
|---|---|
| `names/` | Source data: one `yobYYYY.txt` per year (`name,sex,count`), from SSA |
| `src/babynames/` | Python data pipeline: validates `names/` and generates the app's JSON |
| `data/name_families_gold.toml` | Hand-labeled spelling-variant families, used to test name grouping |
| `web/` | SvelteKit frontend (milestone 1) |
| `tests/` | Pipeline tests (`uv run pytest`) |

## Data pipeline

Requires [uv](https://docs.astral.sh/uv/) (it installs Python 3.15 automatically).

```sh
uv run babynames build      # validate names/ and write web/static/data/
uv run pytest               # run the tests (about 10 s; includes a full round-trip of the data)
```

After the frontend build, write precompressed copies for the web server:

```sh
uv run babynames compress web/build
```

## Adding a new year of data (manual)

1. Download the national data from SSA and copy the new `yobYYYY.txt` into `names/`.
2. Update `SOURCE_VINTAGE` in `src/babynames/build.py` to the date in SSA's readme.
3. Run `uv run babynames build`. It fails loudly if the new file's format differs.
4. Run `uv run pytest`. Update the totals hard-coded in `tests/test_full_dataset.py` after confirming the new numbers.
5. Rebuild the site and redeploy.
