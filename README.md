# Baby Names Explorer

A fast, lightweight web app for exploring 146 years (1880–2025) of U.S. baby-name data from the Social Security Administration. See [docs/DESIGN.md](docs/DESIGN.md) for the requirements and design.

## Layout

| Path | What it is |
|---|---|
| `names/` | Source data: one `yobYYYY.txt` per year (`name,sex,count`), from SSA |
| `src/babynames/` | Python data pipeline: validates `names/` and generates the app's JSON |
| `data/name_families.toml` | Hand corrections to the spelling-variant families |
| `data/name_families_gold.toml` | Hand-labeled spelling-variant families, used to test name grouping |
| `data/record_quirks.toml` | Placeholders and cut-off names to keep out of the risers, fallers and new-name lists |
| `web/` | SvelteKit frontend |
| `deploy/cloudflare/`, `.github/workflows/site.yml` | Public site (Cloudflare Pages), and tests on every pull request |
| `deploy/Caddyfile`, `Dockerfile`, `compose.yaml` | Homelab deployment (Caddy in Docker, behind Pangolin) |
| `tests/` | Pipeline tests (`uv run pytest`) |

## Data pipeline

Requires [uv](https://docs.astral.sh/uv/) (it installs Python 3.15 automatically).

```sh
uv run babynames build      # validate names/ and write web/static/data/
uv run pytest               # run the tests (about 10 s; includes a full round-trip of the data)
```

### Spelling families

The build groups spellings such as Aiden and Ayden with an algorithm plus the corrections in `data/name_families.toml`. To fix a wrong or missing group, see why it happened, edit that file, and rebuild:

```sh
uv run babynames families review --name Aiden   # why each name is in or out
uv run babynames families borderline            # close calls as CSV, most common first
uv run babynames build                          # lists the families that changed
```

## Web app

Requires Node 24 (`nvm use` reads `.nvmrc`). Generate the data first, as above.

```sh
cd web
npm install
npm run dev            # development server with live reload
npm run check          # type-check
npm test               # unit tests (Vitest)
npm run build          # static site in web/build
npx playwright install chromium   # once, for the end-to-end tests
npm run test:e2e       # end-to-end tests against `vite preview` of the build
```

New to Svelte? See [docs/svelte-notes.md](docs/svelte-notes.md).

## Deploying (homelab)

The Docker build runs the whole pipeline (data, site, compression) and serves the result with Caddy:

```sh
docker compose up -d --build                 # serves on port 8080
BABYNAMES_PORT=8088 docker compose up -d --build   # or another port
```

To set the port permanently on one machine, run `cp .env.example .env` and edit it. Compose reads `.env` automatically, and git ignores it.

Then point a Pangolin resource at that port. To run the end-to-end tests against the container:
`cd web && E2E_BASE_URL=http://localhost:8080 npm run test:e2e`.

Over HTTPS, as through Pangolin, the site also works offline: a service worker saves the main pages and everything a visitor opens. Browsers don't allow that on a plain `http://` address, except `localhost`.

## Public site (Cloudflare Pages)

The public copy is set up for Cloudflare Pages' free plan, at `names.jaredmiles.me`. `.github/workflows/site.yml` tests every pull request, and publishes `main` once the tests pass. It skips publishing until the setup below is done. The homelab copy isn't affected.

One-time setup:

1. **Create the project.** With a free Cloudflare account, run `npx wrangler login`, then `npx wrangler pages project create <project> --production-branch=main`. The site will also be reachable at `<project>.pages.dev`.
2. **Create an API token** in the Cloudflare dashboard (My Profile → API Tokens → Create Custom Token) with one permission: Account → Cloudflare Pages → Edit.
3. **Tell GitHub**, under the repository's Settings → Secrets and variables → Actions:
   - Secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
   - Variables: `CLOUDFLARE_PROJECT` (the project name) and `SITE_URL` (`https://names.jaredmiles.me`)
4. **Publish:** push to `main`, or re-run the latest "Site" run on `main`.
5. **Connect the domain.** In the Cloudflare project, open Custom domains and add `names.jaredmiles.me`. *Then* add the CNAME record it shows (`names` → `<project>.pages.dev`) wherever the domain's DNS is managed. In the other order, the address shows an error.
6. **Turn on analytics:** in the project, open Metrics and enable Web Analytics. It starts with the next publish, so re-run the workflow once more.

`SITE_URL` also turns on link previews, the sitemap and the privacy note on the About page, so leave it unset for private copies. To try the Cloudflare version locally:

```sh
(cd web && SITE_URL=https://names.jaredmiles.me npm run build)
deploy/cloudflare/prepare.sh web/build
npx wrangler pages dev web/build
```

## Adding a new year of data (manual)

1. Download the national data from SSA and copy **all** of its `yobYYYY.txt` files into `names/`, replacing the old ones (SSA revises earlier years in each release). Replace `NationalReadMe.pdf` too. SSA blocks command-line downloads, so use a browser.
2. Update `SOURCE_VINTAGE` in `src/babynames/build.py` to the "as of" date in `NationalReadMe.pdf`.
3. Run `uv run babynames build`. It fails loudly if the new file's format differs.
4. Run `uv run pytest`. Update the totals hard-coded in `tests/test_full_dataset.py` after confirming the new numbers.
5. Look at the new year's "On the move" lists. If anything there isn't a real name, add it to `data/record_quirks.toml`.
6. Redeploy the homelab copy with `docker compose up -d --build`. The public site publishes itself when the change reaches `main`.
