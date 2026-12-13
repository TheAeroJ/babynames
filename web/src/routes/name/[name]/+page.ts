// SVELTE(KIT): a `load` function fetches the data a page needs before it renders. Whatever it
// returns arrives in the page component as the `data` prop. The `[name]` folder makes this
// a dynamic route: /name/Mary gives params.name === 'Mary'.

import { loadFamily, loadMeta, loadName, loadSearchLetter, loadTopNames } from '#lib/data.ts';
import { normalizeName } from '#lib/names.ts';
import { suggestNames } from '#lib/search.ts';
import type { PageLoad } from './$types';

// There are 100k+ names, so these pages aren't generated at build time. They're rendered
// in the browser instead (served by the 200.html fallback page).
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ params, fetch }) => {
	const meta = await loadMeta(fetch);
	const name = normalizeName(params.name);
	const data = name ? await loadName(fetch, name) : null;
	if (name && data) {
		// SVELTE(KIT): `family` is returned as a promise, without `await`, so the page appears
		// right away and its `{#await}` block fills the section in when the data arrives.
		const family = data.fam ? loadFamily(fetch, data.fam) : null;
		family?.catch(() => {}); // the page shows the error; this stops an "unhandled" warning
		return { meta, name, data, family, suggestions: [] };
	}

	// Not found: suggest similar spellings, from names with the same first letter plus the
	// most popular names overall.
	const letter = params.name.trim()[0]?.toLowerCase() ?? '';
	const [sameLetter, top] = await Promise.all([loadSearchLetter(fetch, letter), loadTopNames(fetch)]);
	const known = new Set(sameLetter.map((r) => r[0]));
	const rows = [...sameLetter, ...top.filter((r) => !known.has(r[0]))];
	return { meta, name: name ?? params.name, data: null, family: null, suggestions: suggestNames(rows, params.name) };
};
