#!/bin/sh
# Get a finished build ready for Cloudflare Pages: prepare.sh web/build
set -eu
here=$(dirname "$0")
site=$1
test -f "$site/200.html" || { echo "no build in $site" >&2; exit 1; }
cp "$here/_redirects" "$here/_headers" "$site/"
# Without a 404.html, Cloudflare would answer unknown addresses with the home page.
cp "$site/200.html" "$site/404.html"
# Cloudflare compresses files itself. These exist only if `babynames compress` was run.
find "$site" \( -name '*.gz' -o -name '*.zst' \) -delete
count=$(find "$site" -type f | wc -l)
echo "$count files ready (the free plan allows 20,000)"
