import { loadMeta, loadName } from '#lib/data.ts';
import { parseCompare } from '#lib/url.ts';
import type { PageLoad } from './$types';

// The page depends on the query string, which isn't known at build time.
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ url, fetch }) => {
	// SVELTE(KIT): reading url.searchParams.get('n') tells SvelteKit this load depends on `n`.
	// Changing `n` re-runs it; changing only `m` (the metric) doesn't.
	const entries = parseCompare(url.searchParams.get('n'));
	const [meta, found] = await Promise.all([
		loadMeta(fetch),
		Promise.all(entries.map((e) => loadName(fetch, e.name)))
	]);
	// Keep only the lines whose name and sex exist in the data.
	const lines = entries.flatMap((entry, i) => {
		const series = found[i]?.[entry.sex];
		return series ? [{ ...entry, series }] : [];
	});
	return { meta, entries, lines };
};
