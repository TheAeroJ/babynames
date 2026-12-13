import { loadFamily, loadMeta, loadName } from '#lib/data.ts';
import { parseCompare, sameLine, type CompareEntry } from '#lib/url.ts';
import type { PageLoad } from './$types';

// The page depends on the query string, which isn't known at build time.
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ url, fetch }) => {
	// SVELTE(KIT): reading url.searchParams.get('n') tells SvelteKit this load depends on `n`.
	// Changing `n` re-runs it; changing only `m` (the metric) doesn't.
	const asked = parseCompare(url.searchParams.get('n'));
	const [meta, found] = await Promise.all([
		loadMeta(fetch),
		Promise.all(
			asked.map(async (entry) => {
				const name = await loadName(fetch, entry.name);
				const family = entry.all && name?.fam ? await loadFamily(fetch, name.fam) : null;
				return { name, family };
			})
		)
	]);
	// "All spellings" means nothing for a name without a family, so treat it as the name alone,
	// and drop it if that's on the chart too.
	const entries: CompareEntry[] = [];
	const kept: typeof found = [];
	asked.forEach((entry, i) => {
		const fixed = { ...entry, all: found[i].family !== null };
		if (entries.some((e) => sameLine(e, fixed))) return;
		entries.push(fixed);
		kept.push(found[i]);
	});
	// Keep only the lines whose name and sex exist in the data.
	const lines = entries.flatMap((entry, i) => {
		const { name, family } = kept[i];
		const series = (family ?? name)?.[entry.sex];
		return series ? [{ entry, series, leader: name?.fam, spellings: family?.members.length }] : [];
	});
	return { meta, entries, lines };
};
