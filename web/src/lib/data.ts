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
import type { RaceYears } from './race';
import type { DecadeClues, Family, LetterNames, Meta, NameData, SearchRow, Sex, Stories, YearNameRow, YearSummary } from './types';

type Fetch = typeof fetch;

const cache = new Map<string, Promise<unknown>>();

async function fetchJson<T>(fetch: Fetch, url: string, init: RequestInit = {}): Promise<T> {
	const res = await fetch(url, init);
	if (!res.ok) throw new Error(`${res.status} loading ${url}`);
	return res.json();
}

// Every file except meta.json gets ?v=<data version>, so the web server can tell browsers
// to cache them forever: a data rebuild changes the version, and the URL.
const dataUrl = (path: string, version: string | null) =>
	asset(`/data/${path}` as AssetPath) + (version ? `?v=${version}` : '');

function getJson<T>(fetch: Fetch, path: string, version: string | null): Promise<T> {
	const url = dataUrl(path, version);
	let promise = cache.get(url) as Promise<T> | undefined;
	if (!promise) {
		promise = fetchJson<T>(fetch, url, version ? {} : { cache: 'no-cache' });
		// Forget failures, so a later attempt can retry.
		promise.catch(() => cache.delete(url));
		cache.set(url, promise);
	}
	return promise;
}

export function loadMeta(fetch: Fetch): Promise<Meta> {
	return getJson<Meta>(fetch, 'meta.json', null);
}

const shardSets = new WeakMap<string[], Set<string>>();

/** The entry for `name` in a folder of files split up by the start of the name. */
async function loadSharded<T>(fetch: Fetch, folder: string, shards: string[], name: string, version: string) {
	let keys = shardSets.get(shards);
	if (!keys) shardSets.set(shards, (keys = new Set(shards)));
	const key = shardFor(name, keys);
	if (!key) return null;
	const shard = await getJson<Record<string, T>>(fetch, `${folder}/${key}.json`, version);
	return shard[name] ?? null;
}

/** A name's data, or null if the dataset doesn't have it. `name` must already be normalized. */
export async function loadName(fetch: Fetch, name: string): Promise<NameData | null> {
	const meta = await loadMeta(fetch);
	return loadSharded<NameData>(fetch, 'names', meta.shards, name, meta.version);
}

/** A spelling family, by its leading name (`fam` in a name's data). */
export async function loadFamily(fetch: Fetch, leader: string): Promise<Family | null> {
	const meta = await loadMeta(fetch);
	return loadSharded<Family>(fetch, 'families', meta.familyShards, leader, meta.version);
}

export async function loadYear(fetch: Fetch, year: number): Promise<YearSummary> {
	const meta = await loadMeta(fetch);
	return getJson<YearSummary>(fetch, `years/${year}.json`, meta.version);
}

/**
 * Every name listed for one year and sex, in rank order. These lists are big (up to 20,000
 * rows), so they skip the in-memory cache: the browser's own cache makes repeats quick.
 */
export async function loadYearNames(fetch: Fetch, year: number, sex: Sex): Promise<YearNameRow[]> {
	const meta = await loadMeta(fetch);
	return fetchJson<YearNameRow[]>(fetch, dataUrl(`years/${year}-${sex}.json`, meta.version));
}

/** Everything on the Discover page. */
export async function loadStories(fetch: Fetch): Promise<Stories> {
	const meta = await loadMeta(fetch);
	return getJson<Stories>(fetch, 'stories.json', meta.version);
}

/** The names behind one letter on the Discover page. */
export async function loadLetterNames(fetch: Fetch, end: 'first' | 'last', letter: string): Promise<LetterNames> {
	const meta = await loadMeta(fetch);
	return getJson<LetterNames>(fetch, `letters/${end}-${letter}.json`, meta.version);
}

/** The most common names of every year, for the animated race. */
export async function loadRace(fetch: Fetch): Promise<Record<Sex, RaceYears>> {
	const meta = await loadMeta(fetch);
	return getJson<Record<Sex, RaceYears>>(fetch, 'race.json', meta.version);
}

export async function loadDecadeClues(fetch: Fetch): Promise<DecadeClues> {
	const meta = await loadMeta(fetch);
	return getJson<DecadeClues>(fetch, 'games/decade.json', meta.version);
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
