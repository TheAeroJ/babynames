// Loading the static JSON files in web/static/data (written by `uv run babynames build`).
//
// Every loader takes a `fetch` argument. Inside a SvelteKit `load` function, pass the
// `fetch` it provides: it works during prerendering and lets SvelteKit reuse responses
// when the page hydrates. In a component's event handler, the browser's global `fetch`
// is fine.
//
// Results are cached for the lifetime of the page, so moving between names that share
// a shard, or coming back to a page, doesn't download anything again.

import { asset } from '$app/paths';
import type { AssetPath } from '$app/types';
import { shardFor } from './names';
import type { Meta, NameData, SearchRow, YearSummary } from './types';

type Fetch = typeof fetch;

const cache = new Map<string, Promise<unknown>>();

function getJson<T>(fetch: Fetch, path: string, version: string | null): Promise<T> {
	// Every file except meta.json gets ?v=<data version>, so the web server can tell
	// browsers to cache them forever: a data rebuild changes the version, and the URL.
	const url = asset(`/data/${path}` as AssetPath) + (version ? `?v=${version}` : '');
	let promise = cache.get(url) as Promise<T> | undefined;
	if (!promise) {
		promise = fetch(url, version ? {} : { cache: 'no-cache' }).then((res) => {
			if (!res.ok) throw new Error(`${res.status} loading ${path}`);
			return res.json() as Promise<T>;
		});
		// Forget failures, so a later attempt can retry.
		promise.catch(() => cache.delete(url));
		cache.set(url, promise);
	}
	return promise;
}

export function loadMeta(fetch: Fetch): Promise<Meta> {
	return getJson<Meta>(fetch, 'meta.json', null);
}

let shardSet: { version: string; keys: Set<string> } | null = null;

/** A name's data, or null if the dataset doesn't have it. `name` must already be normalized. */
export async function loadName(fetch: Fetch, name: string): Promise<NameData | null> {
	const meta = await loadMeta(fetch);
	if (shardSet?.version !== meta.version) shardSet = { version: meta.version, keys: new Set(meta.shards) };
	const key = shardFor(name, shardSet.keys);
	if (!key) return null;
	const shard = await getJson<Record<string, NameData>>(fetch, `names/${key}.json`, meta.version);
	return shard[name] ?? null;
}

export async function loadYear(fetch: Fetch, year: number): Promise<YearSummary> {
	const meta = await loadMeta(fetch);
	return getJson<YearSummary>(fetch, `years/${year}.json`, meta.version);
}

/** Every name starting with `letter`, alphabetically. */
export async function loadSearchLetter(fetch: Fetch, letter: string): Promise<SearchRow[]> {
	const meta = await loadMeta(fetch);
	if (!meta.letters.includes(letter)) return [];
	return getJson<SearchRow[]>(fetch, `search/${letter}.json`, meta.version);
}

/** The 10,000 most popular names, alphabetically. */
export async function loadTopNames(fetch: Fetch): Promise<SearchRow[]> {
	const meta = await loadMeta(fetch);
	return getJson<SearchRow[]>(fetch, 'search/top.json', meta.version);
}
