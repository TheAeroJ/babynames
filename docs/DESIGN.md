# Baby Names Explorer: Requirements & Design

**Status:** Draft v0.3 (decisions from review incorporated; see §11) · **Last updated:** 2026-12-12

---

## 1. Summary

A fast, lightweight, static web app for exploring 146 years of U.S. baby-name data from the Social Security Administration. Visitors can look up any name, see how its popularity has changed, compare names, browse any year, find surprising trends, and play a few name games.

**Core architecture:** a Python build step turns the raw `names/yob*.txt` files into small precomputed data shards. A static frontend loads only the shards it needs, so there is **no server and no database at runtime**. The site can be hosted on any static host or CDN.

---

## 2. The data

### 2.1 Source format

Source: SSA national data, *"Tabulated based on Social Security records as of March 1, 2026"* (see `NationalReadMe.pdf`). Each release also revises earlier years slightly, so a refresh replaces every file.

- One file per year: `names/yobYYYY.txt`, covering **1880–2025** (146 files).
- Each row is `name,sex,count`, e.g. `Olivia,F,13544`.
- Names are 2–15 characters. Sex is `F` or `M`.
- Rows are sorted by sex, then by count descending, then alphabetically. The row's position within its sex is the official **rank**.
- **Privacy floor:** a name–sex pair appears in a year's file only if it had **5 or more** occurrences that year.

### 2.2 Dataset profile (measured from the files)

| Metric | Value |
|---|---|
| Total rows (name × sex × year) | 2,181,032 |
| Distinct names | 105,966 |
| Distinct name–sex series | 117,820 |
| Names given to both sexes | 11,854 |
| Total registered births covered | 375.4 M |
| Name–sex series with fewer than 100 total births | 73,200 (62%), a very long tail |
| Raw size on disk | 26 MB |
| Year with the most distinct names | 2008 (32,546) |
| Rows in 1880 vs. 2025 | 2,000 vs. 31,227 |
| Share of births going to the top 10 names (F / M) | 1880: 24.6% / 44.2% · 1950: 24.1% / 33.8% · 2025: **7.0% / 8.0%** |

The last row is a good example of the kind of story the app should tell: name diversity has exploded. In 1950, one in three male babies got one of the ten most popular names. Today it is fewer than one in twelve.

### 2.3 Data caveats the UI must communicate

1. **These are SSN registrations, not all births.** Coverage before about 1937 is low and skewed, because people applied for SSNs later in life, so the early years undercount. This is especially true for males. The "births" denominator is therefore always *the sum of listed records for that year and sex*, not true census births.
2. **Names below the 5-per-year threshold are missing.** Rare names have gaps, and every total is a lower bound.
3. **Spelling variants are separate names.** Aiden, Aidan, and Ayden are three different names in the data. The data doesn't group them, so the app groups them into **name families** itself, using an algorithm plus manual overrides (§5.8).
4. **The data says nothing about ethnicity, region, or meaning.** The app should not invent these. Name meanings and origins would require a separate licensed source and are out of scope for v1.
5. **Some entries aren't real names.** There are placeholders such as "Infant" and "Unknown", and in 1989 only, some names are cut off at eight letters ("Christop", 1,082 births). Counts are never altered, but these are kept out of the year-over-year lists (§6.3).

---

## 3. Goals and non-goals

### Goals
- **Interesting:** surface non-obvious stories, such as fads, sex-flips, one-hit wonders, and the diversity explosion.
- **Informative:** give honest, correctly normalized numbers with clear caveats.
- **Fun:** add playful interactions and shareable results.
- **Fast:** make every interaction feel instant (budgets in §7).
- **Lightweight:** keep the JS bundle small and avoid running backend infrastructure.

### Non-goals (v1)
- User accounts, saved lists synced across devices, or comments.
- State-level or territory data (SSA publishes it separately; possible v2).
- Name meanings and etymology.
- Baby-name *recommendations* based on personal data.

---

## 4. Users and core use cases

| Persona | Wants to… |
|---|---|
| **Curious visitor** | Look up their own name or a friend's and see how it has changed over time. |
| **Expecting parent** | Check whether a name is rising or falling, how common it is now, and what similar names are doing. |
| **Trivia / data nerd** | Browse trends, extremes, and oddities, and share interesting charts. |
| **Writer / game master** | Find period-appropriate names (e.g., "popular female names in 1925"). |

---

## 5. Functional requirements

Priority: **P0** = MVP, **P1** = fast follow, **P2** = nice-to-have.

### 5.1 Global
- **R-G1 (P0)** Instant search with type-ahead across all 103k names. Ranking prefers popular names, and results show which sexes use the name.
- **R-G2 (P0)** Every view has a shareable, bookmarkable URL that encodes its state (name, sex, years, metric).
- **R-G3 (P0)** Metric toggle wherever relevant: **raw count**, **per million births** (the default for cross-era comparisons), and **rank**.
- **R-G4 (P0)** Responsive from 360 px phones to desktop, with light and dark themes.
- **R-G5 (P0)** Accessibility: WCAG 2.2 AA, full keyboard navigation, and a data-table alternative for every chart.
- **R-G6 (P0)** Sex is labeled **Female / Male** everywhere, matching the source data. Female and male series use consistent colors throughout the app, and the colors never carry the meaning alone.
- **R-G7 (P1)** Caveat badges and tooltips wherever pre-1937 data or below-threshold gaps affect the chart.

### 5.2 Name profile: `/name/:name` (P0)
The heart of the app.
- **Popularity chart** for 1880–2025 with the F and M series overlaid. It shows the selected metric, and hovering a year shows its count, rank, and per-million value.
- **Headline stats:** total people with the name, peak year (with count and rank), current rank (latest year), first year recorded, and % F vs. % M over all time and in the latest year.
- **Trend verdict:** a plain-language label computed from the data, such as *"Rising fast"*, *"Classic (steady for 100+ years)"*, *"Fad (spiked and crashed)"*, *"Comeback"*, *"Vintage, waiting for a revival"*, or *"Sex-flipped (mostly M → mostly F)"*. (Built in M2 with 13 labels; rules in §6.3.)
- **"Typical birth year":** the median birth year of everyone given the name, e.g. *"Most people named Gertrude were born around 1915."* (Deferred: a living-population estimate that uses actuarial life tables; see §12.)
- **Similar trajectories:** 5–10 names whose normalized curves are most similar (precomputed). For example, looking up Jennifer could show Amy, Melissa, and Heather. Members of the name's own family (§5.8) are **excluded**, so the list isn't just respellings (decided, D10).
- **Name family (P1):** the name's spelling variants (§5.8), with a toggle that charts the whole family's combined popularity.

### 5.3 Compare: `/compare?n=Emma-F,Olivia-F,Liam-M` (P0)
- Overlay up to 6 name–sex series on one chart with consistent colors.
- Add or remove names inline, switch a name to all its spellings (§5.8), and switch the metric.
- Show a small table of peak year, total, and latest-year rank for each name.

### 5.4 Year view: `/year/:year` (P0)
- Top 100 names per sex, with rank movement versus the previous year (▲ ▼ NEW).
- Each list expands to **every name** in that year's file, with a filter box. The full list is downloaded only when opened, and Back returns to the same place in it. Movement stops at rank 1,000: below that most names are tied and ranked alphabetically, so it would be noise.
- Biggest risers and fallers for that year, scored so that small wobbles in rare names don't crowd out real changes (§6.3).
- Debut names: names appearing for the first time.
- A "Born in ___?" entry point from the home page. This is a very personal and shareable hook.
- **(P1, built in M3)** An animated bar-chart race of the top 10 across a chosen range of decades, at `/race?sex=M&from=1950&to=1990`. The longest bar always fills the width. Beside each bar are up to three numbers, chosen with checkboxes (`?show=percent.count.perMillion`): the percentage of that sex's babies, the number of babies, and births per million. For each name, the number that changed most since the year before (in proportion) is bold. The two shares always change together, so births per million stands for both, and the choice is really between the count and the share: in the 1946 baby boom most names' counts jumped while their shares held steady. It has play/pause, three speeds and a year slider, and never starts by itself. With reduced motion it shows one still picture per year. Linked from the Years and Discover pages.

### 5.5 Trends & discoveries: `/discover` (P1)
**Built in M2** as one prerendered page with seven sections. The letters section greys out letters that never reached 2% of girls or of boys in any year (counted separately for first and last letters). Below the chart, a bar per sex splits the letter's babies between its 8 most common names and all the others, in each sex's peak year or any year picked on the chart. The top 8 cover a median of 78% of a letter's babies in its peak year; listing every name isn't practical (girls' names ending in A: 7,973 in 2006). Average name length is part of the same section, and the "extinct" list needs a name's peak to be in 1920 or earlier.

Precomputed "story" cards, each linking into the name, year, or compare view:
- **Diversity explosion:** the share of births going to the top 10 / top 100 names over time, and distinct names per year.
- **Sex-flippers:** names whose majority sex changed (Leslie, Ashley, Lindsey, and others, all detected from the data).
- **Most unisex now:** names closest to 50/50 with meaningful volume.
- **One-hit wonders and fads:** the sharpest spike-and-crash curves, which often line up with pop-culture moments. The app shows the curve and lets users connect it to the moment, rather than claiming a cause.
- **Comebacks:** names that bottomed out and recovered (old-fashioned revivals).
- **Letters and sounds:** first-letter and last-letter shares over time (e.g., the rise of male names ending in "-n"), and average name length.
- **Extinct names:** names popular before 1920 that no longer reach the threshold.

### 5.6 Play: `/play` (P1–P2)
**Both P1 games are built (M3).** Each game is dealt from a number in the URL (`?game=1234`), so sending someone the link challenges them with the same names. A data rebuild can change what a number deals. Best scores are kept in the browser's `localStorage`, with confetti when one is beaten.

- **Guess the Decade (P1):** shown a set of five names from one year, guess the decade. Score by distance: 100 points for the right decade, then 60, 30, 10 and 0. A game is five rounds from five different decades. Each round has three names that point strongly to the year and two vaguer ones (§6.3), and the answer shows all five on a chart.
- **Higher or Lower (P1):** was *Name A* or *Name B* more popular in year Y? Keep going until a wrong answer. Both names come from that year's top 100, and the gap narrows from at least 4× to about 1.15–1.5×.
- **Name Roulette (P2):** a random name with optional filters (era, sex, rarity band, starting letter). Useful for parents and writers.
- **Shareable cards (P2, built in M3 for names):** "Make a card" on a name page draws a 1200 × 630 picture (saved at twice that size) with the name, its trend label, four key numbers and a chart. It's drawn in the browser with a `<canvas>` (`web/src/lib/card.ts`), so nothing is uploaded. With "Combine all spellings" on, the card covers the whole family. Saving always works; the share button needs HTTPS. Link previews (OG images) aren't included, because name pages aren't prerendered.

### 5.7 About (P0)
- Data source, methodology (normalization, rank, trend labels, how name families are formed), caveats, and data vintage.

### 5.8 Name families: spelling-variant grouping (P1)
The goal is to treat Aiden, Aidan, Ayden, and Aden as one "family" when that is useful, so users can see the combined picture. The groups are formed by an algorithm and corrected with manual overrides. **Precision matters more than recall:** a wrong merge (Mario counted as a form of Maria) is more embarrassing than a missed one.

**How it works (built in M2, `src/babynames/families.py` and `sounds.py`):**
1. **Sound:** two names can only match if they share a pronunciation key. Double Metaphone was the original plan, but it drops most vowels and gives Kate and Katie, or Maria and Mario, the same code. The key used instead keeps the consonants, the first vowel sound and the ending, and lists every plausible reading of ambiguous spellings.
2. **Score:** mostly how alike the two popularity curves are. Costs are subtracted for a different female/male mix, large spelling differences, a different number of syllables, and a different stressed ending (Christine/Kristen, Alana/Alina). The cutoff is 0.72.
3. **Grouping without chaining:** names are taken from most to least popular. Each joins the best-scoring leader it matches directly, or leads its own family. This stops drift like Mary → Marie → Maria → Mario. Leaders need **≥ 500 total births** (D9); members need ≥ 100, because rarer names have curves too patchy to judge.
4. **Overrides:** [`data/name_families.toml`](../data/name_families.toml), applied with the algorithm:
   ```toml
   merge = [["Steven", "Stephen"]]             # one family; the first name leads
   split = [["Rachel", "Rachelle", "Raquel"]]  # keep all of these apart
   exclude = ["Unknown"]                       # never in a family
   ```
5. **Review tooling:**
   - `babynames build` lists the families that changed since the last build.
   - `babynames families review --name Aiden` explains why each name was included or rejected.
   - `babynames families borderline` prints close calls as CSV, most common names first.
6. **Evaluation:** a hand-labeled gold set, [`data/name_families_gold.toml`](../data/name_families_gold.toml) (175 families, 61 distinct pairs). Tests fail if **pairwise precision drops below 95%** (D9) for the algorithm alone, so that overrides can't hide a broken rule.
   - **`[[family]]` entries** list the true members of a family; every pair of members counts as a positive.
   - **`[[distinct]]` entries** are look-alike pairs that must never share a family, such as Maria/Mario.
   - **Labeling rule:** a family is *one name spelled different ways*. Nicknames, forms in other languages, female/male counterparts, and names that only look alike are all excluded.

**Result:** 5,294 families. On the gold set the algorithm alone reaches 99% precision and 88% recall, and 100% for both with overrides. Those figures are flattering, because the rules and overrides were tuned against the gold set. In a random sample of 230 pairs outside it, weighted by births and judged by Claude, about 95% looked right. The obvious errors found there were then fixed. Expect some mistakes among less common names.

**In the UI:**
- The name page shows its family, links to each member, and has a "Combine all spellings" chart toggle (`?all=1`). ✅
- On the compare page, a name with a family has an "All spellings" switch that charts the whole family as one line, marked with a "+" (`?n=Aiden-M-0-all`). A single spelling and its family can be on the chart together, but the same family can't be added twice from the page.
- (P2) The year view can optionally rank families instead of exact spellings. Rankings can change noticeably when spellings are combined, which could make a good Discover story.
- Families are always labeled as *estimated groupings*. The about page explains the method.

---

## 6. Architecture

```
names/yob*.txt ──► Python build pipeline (src/babynames) ──► web/static/data/*.json
                                                                  │
                         Static frontend (Vite) ◄─────────────────┘
                                  │
                          Static host / CDN (no backend)
```

### 6.1 Why a static, precomputed design
- The data is **historical and immutable**. It changes only when SSA publishes a new year.
- The questions it answers are predictable and can be computed ahead of time.
- Shipping the whole dataset (26 MB raw) or an in-browser SQL engine (DuckDB-WASM is several MB) would break the "lightweight" goal. Precomputed shards keep each view's payload to a few tens of KB.
- Running no server means no cost, no scaling problems, and nothing to keep up.

### 6.2 Build pipeline (Python, in `src/babynames`)
Use the existing uv project with a CLI entry point (`babynames build`). Start with stdlib only. Add `polars` only if build time becomes painful; for 2.2 M rows, stdlib should finish in seconds.

Steps:
1. **Ingest and validate:** parse all files and assert the expected invariants (format, years, counts ≥ 5, sort order). The build fails loudly on anomalies.
2. **Year totals:** for each year and sex, compute the summed counts and the number of distinct names. These are the normalization denominators.
3. **Series:** for each name–sex pair, build a dense array of counts from its first year to its last, with 0 for years below the threshold. Store ranks in the same way.
4. **Derived stats:** total, peak, median birth year, % F, trend label, similarity vectors, and similar-name lists (§6.3).
5. **Rankings and stories:** per-year top lists and movers, plus the story datasets for `/discover`.
6. **Emit** compact JSON. `meta.json` carries a `version` hash of all outputs for cache-busting, and the build is deterministic: the same input always gives the same bytes.
7. **Compress** (`babynames compress <site dir>`): after the frontend build, write `.gz` and `.zst` copies of every text asset over 1 KB. Both use only the standard library (`gzip`, and `compression.zstd` from Python 3.14+). Brotli would need a third-party package, and zstd compresses about as well; browsers without zstd support fall back to gzip.

**M0 result:** the build reads and validates all 2,181,032 rows and writes about 2,100 files in under 10 seconds.

### 6.3 Data artifacts (built in M0)

| File | Contents | Measured size (gzip) | Loaded when |
|---|---|---|---|
| `meta.json` | Year range, per-year totals and distinct counts, vintage, version, shard list | ~5 KB | App start |
| `search/top.json` | The 10k most popular names as `[name, F total, M total]`, alphabetical | 72 KB | App start (idle) |
| `search/{a..z}.json` | All names, one file per first letter, same row format | ≤ 57 KB each | Typing a rare name |
| `names/{prefix}.json` | Year-by-year counts and ranks for every name with that prefix (1,422 shards) | median 2 KB, max 69 KB | Opening a name |
| `families/{prefix}.json` | Each family's members with totals, and its combined counts by sex (259 shards) | median 3 KB, max 63 KB | Opening a name that has a family |
| `years/{year}.json` | Totals, top 100 per sex with previous rank, top 10 climbers, fallers and debuts | ~2.5 KB | Year view |
| `years/{year}-{F,M}.json` | Every name for one year and sex in rank order, as `[name, count]`, plus the previous rank for the top 1,000 | median 27 KB, max 85 KB | Expanding a year list |
| `stories.json` | The Discover page's lists, small charts, and letter and variety shares by year | 13 KB | Discover page (built into its HTML) |
| `letters/{first,last}-{letter}.json` | The 8 most common names with that letter, plus totals, by sex and year (52 files) | max 12 KB | Picking a letter on the Discover page |
| `race.json` | The 15 most common names per year and sex, as `[name, count]`, plus the year before's count for names new to the list. The race shows 10; the rest let names slide in and out | 20 KB | Opening the race |
| `games/decade.json` | 24 clue names per year and sex for Guess the Decade | 13 KB | Starting that game |

Higher or Lower uses the `years/{year}.json` files, so it needs no data of its own.

**Series encoding:** `{"Mary": {"F": {"y0": 1880, "c": [7065, ...], "r": [1, ...]}, "M": {...}}}`. `c` holds counts and `r` official ranks, densely from `y0` to the series' last year, with 0/0 for years below the threshold. A name in a family also has `"fam"`, the name that leads it. Names with at least 1,000 births also have `"trend"`, a label and the year it hinges on (`["fad", 1972]`), and usually `"sim"`, up to 8 names with similar histories. Ranks are stored because the client can't recompute them without every name. Per-million values are derived on the client from the `meta.json` totals.

**Shard lookup:** names are grouped by their first two letters. A group over 200 KB uncompressed is split by the next letter, repeatedly; for example `mar` → `mary`. The client lowercases the name and uses the **longest key in `meta.shards` that is a prefix of it**.

**Movers:** risers and fallers are names listed in both years and ranked in the top 1,000 in at least one. They are ordered by a two-proportion z-score: the change in the name's share of births divided by the variation expected from chance. Rows are `[name, count, previous count]`, and the page shows births per million. An earlier version used the ratio of ranks, which filled the lists with rare names, because ranks sit close together at the bottom. Raw births would have the opposite problem and favor names that are simply common. Debuts are names appearing for the first time for that sex. Placeholders ("Infant", "Unnamed") and names cut off at eight letters in the 1989 file ("Christop") are left out of all three lists; see `data/record_quirks.toml`.

**Trend labels** (`src/babynames/trends.py`): every name with at least 1,000 births gets the first label that fits its popularity curve (babies per million of the same sex, summed over both sexes, averaged over five years): flipped, classic, gone, comeback, fad, new, rising, vintage, era, falling, steady, high, past. The thresholds were tuned by eye on well-known names, and the About page states them in plain words. The stories on `/discover` reuse the labels.

**Similar histories:** two curves are compared by shape only. Each is scaled to the same area and square-rooted, and their dot product is the likeness (1 = identical). A list needs a likeness of at least 0.95, so a name with a unique history, such as Katina, has none. Suggestions are for the same sex, have at least 5,000 births, and include at most one spelling per family and none from the name's own (D10). Near-ties favor the better-known name. Skipping pairs whose median years differ by over 10 keeps this to about a second with no extra libraries.

**Stories** (`src/babynames/stories.py`): each list has 10 names, chosen by rule, with one spelling per family:
- *Fads:* "fad" names by peak height divided by the square of the spike's width, so tall, narrow spikes come first.
- *Comebacks:* "comeback" names by how popular they were at both ends and how deep the dip was.
- *Switched sides:* "flipped" names by births in the smaller of their two eras, which favors names really used both ways.
- *Unisex:* 40–60% female in the latest year, with at least 1,000 births, most even first.
- *Gone:* "gone" names that peaked by 1920, highest peak first.

**Decade clues** (`src/babynames/games.py`): for each year, the top 100 names per sex are scored by how much of their all-time popularity falls within 7 years of it. The 12 highest are "strong" clues (Linda in 1950), and 12 more are spread over the rest. Only one spelling per family is used.

### 6.4 Frontend
- **Framework (decided):** **SvelteKit 3** (Svelte 5) with `adapter-static`, Vite, and TypeScript, on Node 24 LTS (pinned in `.nvmrc`). The build produces plain static files, so there is still no runtime server. SvelteKit adds file-based routing and pre-rendering, which are the standard way to structure a Svelte app.
- **Learning-friendly code:** you are new to Svelte, so the code should also teach it:
  - Use idiomatic **Svelte 5 runes** (`$state`, `$derived`, `$effect`, `$props`) throughout, with no legacy Svelte 4 syntax.
  - Keep components small and single-purpose.
  - Add a short comment the first time each Svelte concept appears in the codebase.
  - Keep `docs/svelte-notes.md` as a running learning log of each concept, where it is used, and links to the official tutorial.
  - Introduce concepts in milestone order: components and props → runes and reactivity → routing and `load` functions → stores and context → transitions and actions.
- **Routing (as built in M1):** `/`, `/about`, `/year` and all 146 `/year/:year` pages are prerendered to HTML. Name and compare pages are rendered in the browser from a `200.html` fallback. Prerendering popular name pages for SEO and link previews is deferred: SvelteKit would inline each page's whole data shard into the HTML, so it needs a different loading approach first.
- **Charts (changed in M1):** a hand-written SVG line chart component (`LineChart.svelte`) instead of uPlot. With at most 146 points × 6 series, SVG is fast enough. It costs no extra bundle size, gives full control over accessibility (keyboard "slider" over the years, table view, direct labels), and is good Svelte practice.
- **State:** the URL is the source of truth for view state. `localStorage` holds only conveniences (theme, recent searches, game best scores).
- **Search:** in-memory prefix matching over the sorted name list, plus a small fuzzy fallback (edit distance ≤ 1) for typos. This needs no library.
- **Offline (built in M3, `src/service-worker/index.ts`):** a service worker saves the app, the main pages and their data on the first visit (about 250 KB), and every name and year opened after that (the latest 400 data files).
  - Build files and data are served from the saved copy first, since their URLs change whenever their content does. The plan was stale-while-revalidate, but with versioned URLs there's nothing to revalidate.
  - Pages and `meta.json` come from the network first, so an update shows on the next visit. The saved copy is used if the network fails, the answer is a 404 or 5xx (the proxy saying the site is down), or 4 seconds pass.
  - Redirected responses are never saved, so a sign-in page in front of the site can't end up in the cache.
  - Browsers only allow this over HTTPS or on localhost. On a plain `http://` homelab address the site works without it.
- **Styling:** plain CSS with custom properties as design tokens, and no CSS framework. One accent color per sex series, plus colorblind-safe palettes for compare.

### 6.5 Hosting
**Phase 1 (decided): homelab, for family and friends.**
- Package the site as a small Docker image running **Caddy** with `file_server { precompressed zstd gzip }`, which serves the build's `.zst`/`.gz` files directly. Alternatively, a plain Caddy or nginx config can point at the `build/` directory.
- **Remote access through Pangolin** (decided, D8). Pangolin already runs on a VPS that is tunneled to the homelab, so the site is exposed as a Pangolin resource:
  - Pangolin handles the public hostname and TLS, so Caddy serves plain HTTP inside the homelab and needs no certificates.
  - The site gets its own subdomain, so the base path can stay `/`.
  - Pangolin's built-in access controls (SSO, password, PIN, or email whitelist) can limit access to family and friends until a public launch. Turning them off is how the site "goes public" without moving it.
  - Check that the `Content-Encoding` and `Cache-Control` headers survive the proxy unchanged.
- Deploying is manual: `babynames build && npm run build && docker compose up -d --build`. The deploy steps are documented in the README.
- Keep the site's base path configurable (SvelteKit `paths.base`) so it can run under a subpath such as `homelab.local/names/`.

**Phase 2 (M4): public hosting on Cloudflare Pages.** Chosen because it's free, its limits page lists no bandwidth cap, it allows the headers and rewrites the site needs, and includes free, cookieless visitor statistics (D3).
- GitHub Pages was the main alternative. It also supports custom domains, but has no visitor statistics for sites, no control over caching, and answers name pages with a 404 status.
- Cloudflare recommends its newer Workers hosting for new sites, but that needs the whole domain's nameservers moved to Cloudflare. Pages needs only one CNAME record for a subdomain. Moving later would be easy.
- GitHub Actions tests each change, then uploads the finished build, so the Python and Node versions stay under our control. `deploy/cloudflare/` holds the rewrites and headers that match the Caddyfile.
- The build reads `SITE_URL`. When set, pages get link-preview tags, `sitemap.xml` is filled in, and the About page explains the statistics. The homelab build leaves it empty.
- Name pages share one general link preview. Individual ones would need a file per name (over 100,000, and the free plan allows 20,000), or a small function at Cloudflare.

Requirements in both phases:
- Serve the precompressed `.zst`/`.gz` files with the correct `Content-Encoding`.
- Use long-lived immutable caching for hashed assets and data.
- Use an SPA fallback for routes that are not pre-rendered.

---

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| **Initial load** | JS ≤ 80 KB gzipped on the critical path, LCP ≤ 1.5 s on a mid-tier phone over 4G, Lighthouse performance ≥ 95 |
| **Interaction** | Type-ahead results ≤ 50 ms after a keystroke; name view renders ≤ 300 ms after selection on a cold shard and ≤ 50 ms on a warm one |
| **Payload** | No single data fetch > 100 KB compressed (enforced by a test); a typical name view fetches ≤ 1 shard |
| **Accessibility** | WCAG 2.2 AA, respects `prefers-reduced-motion`, table alternatives for charts |
| **Browser support** | Last 2 versions of evergreen browsers, iOS Safari 16+ |
| **Privacy** | No third-party trackers. Analytics are deferred (P2). If added later, use a cookieless, self-hostable option such as Umami, Plausible, or GoatCounter; this fits the homelab well |
| **Correctness** | Pipeline output is verified against the raw files in tests (§9) |
| **Maintainability** | Data refresh is **manual** (decided): replace all the `yobYYYY.txt` files, run `babynames build`, review the families diff, and redeploy. Nothing else needs to change, and the README documents the steps |

---

## 8. UX and visual design direction

- **Tone:** warm, playful, and trustworthy, like a modern almanac rather than a dashboard.
- **Home page:** one big search box ("What's your name?"), a "Born in ___?" year picker, and a rotating row of story cards (e.g. *"In 1950, a third of male babies got a top-10 name. In 2025, fewer than 1 in 12 did."*).
- **Name page layout:** the name set in large display type, a one-line trend verdict, the full-width chart, a stat tiles row, and then the similar names and name family sections.
- **Charts:** clean axes, era annotations (world wars, baby boom) as light background bands, and direct labels instead of legends where possible.
- **Microinteractions:** chart lines draw in on load (unless reduced motion is on), plus subtle confetti when a game score beats the player's personal best.
- **Empty and edge states:** "No babies were recorded with this name (it may have had fewer than 5 per year)", suggestions for misspellings, and an explanation when a series has gaps.

---

## 9. Testing strategy

- **Pipeline (pytest):**
  - Per-year sums equal the raw file sums.
  - Ranks match the order in the raw files, including alphabetical tie-breaking.
  - Every series round-trips: decoding the shards gives back exactly the 2,181,032 source rows.
  - Golden-file snapshot tests for a handful of names (Mary, Linda, Jennifer, Liam, Leslie).
- **Frontend unit (Vitest):** metric derivation, search ranking, URL state encoding and decoding, and trend-label logic.
- **End-to-end (Playwright):** search → name → compare → share URL round-trip; year view; one game loop.
- **Performance budget in CI:** bundle size check and Lighthouse CI against the budgets in §7.

---

## 10. Milestones

| Phase | Scope | Exit criteria |
|---|---|---|
| **M0: Pipeline** ✅ | Ingest, validate, emit `meta`, search, name shards, and years; with tests | `babynames build` produces the data in < 30 s; round-trip test passes |
| **M1: MVP** ✅ | Home, search, name profile, compare, year view, about | All P0 requirements; performance budgets met; running in the homelab |
| **M2: Discover + families** ✅ | Story datasets and cards, trend labels, similar names, caveat badges, name families (§5.8) with the overrides file and review tooling | 6+ story cards live; families meet the precision target on the gold set |
| **M3: Play & polish** ✅ | Games, share cards, offline support, bar-chart race | P1 complete |
| **M4: Extras** | Name roulette, analytics, public hosting, state data; life-table estimates (§12) if a source is found | As prioritized |

---

## 11. Decisions and open questions

### Decided (2026-12-09)
| # | Topic | Decision |
|---|---|---|
| D1 | Framework | SvelteKit (Svelte 5) with a static adapter. The code should double as a way to learn Svelte (§6.4). |
| D2 | Hosting | Start in the homelab for family and friends (Docker + Caddy); public hosting on Cloudflare Pages from M4 (§6.5). |
| D3 | Analytics | Cloudflare Web Analytics on the public site only (M4): free and cookieless. Replaces the earlier plan for a self-hosted tool. |
| D4 | Living-population estimates | Deferred as a reach goal because there is no data source yet (§12). |
| D5 | Spelling variants | Group algorithmically, with manual overrides (§5.8). |
| D6 | Sex labels | Female / Male. |
| D7 | Data refresh | Manual. |
| D8 | Homelab access | Exposed as a resource through Pangolin (a VPS tunneled to the homelab). Pangolin handles TLS and access control (§6.5). |
| D9 | Name family thresholds | ≥ 500 total births to lead a family; ≥ 95% pairwise precision on the gold set. The gold set was drafted by Claude and reviewed by the owner. |
| D10 | Similar trajectories | Exclude the name's own family members. |

### Still open
Nothing at the moment.

## 12. Future / reach goals
- **Living-population estimates** ("How many Gertrudes are alive today?", "median age of living Lindas"). These need survival probabilities by birth year and sex. A possible source to evaluate is the **SSA Office of the Chief Actuary cohort life tables** (Actuarial Study No. 120, *Life Tables for the United States Social Security Area 1900–2100*). It is public and matches this dataset's SSA origin, but it would need to be extracted and checked. The estimates would be labeled clearly as modeled.
- **State-level data** (SSA publishes it separately).
- **Analytics dashboard** (D3).
