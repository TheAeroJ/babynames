import { redirect } from '@sveltejs/kit';
import { loadDecadeClues, loadMeta } from '#lib/data.ts';
import { dealDecades, newSeed, parseSeed } from '#lib/games.ts';
import type { PageLoad } from './$types';

// The game depends on the query string, which isn't known at build time.
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ url, fetch }) => {
	const seed = parseSeed(url.searchParams.get('game'));
	// SVELTE(KIT): `redirect` stops this load and goes to another URL. Here that's the same page
	// with a game number, so the address can be shared right from the start.
	if (!seed) redirect(307, `${url.pathname}?game=${newSeed()}`);
	const [meta, pool] = await Promise.all([loadMeta(fetch), loadDecadeClues(fetch)]);
	return { meta, seed, rounds: dealDecades(seed, pool) };
};
