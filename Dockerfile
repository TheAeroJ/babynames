# syntax=docker/dockerfile:1
# Builds the whole site from source and serves it with Caddy:
#   1. data:     Python pipeline turns names/ into JSON
#   2. web:      SvelteKit builds the static site around that JSON
#   3. compress: write .zst/.gz copies of every text file
#   4. final:    Caddy serving the result (about 170 MB image, mostly the data; no Python or Node)

FROM python:3.15-slim AS data
COPY --from=ghcr.io/astral-sh/uv:0.13.6 /uv /bin/uv
ENV UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy UV_COMPILE_BYTECODE=0
WORKDIR /src
COPY pyproject.toml uv.lock .python-version README.md ./
COPY src ./src
RUN uv sync --frozen --no-dev
COPY names ./names
COPY data ./data
RUN uv run --frozen --no-dev babynames build --out /out/data

FROM node:24-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
COPY --from=data /out/data ./static/data
# Set to serve from a subpath, e.g. --build-arg BASE_PATH=/names
ARG BASE_PATH=""
RUN BASE_PATH="$BASE_PATH" npm run build

FROM data AS compress
COPY --from=web /web/build /site
RUN uv run --frozen --no-dev babynames compress /site

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=compress /site /srv
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
