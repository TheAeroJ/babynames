import { redirect } from '@sveltejs/kit';
import { loadMeta } from '#lib/data.ts';
import { newSeed, parseSeed } from '#lib/games.ts';
import type { PageLoad } from './$types';

// As for Guess the Decade: the game depends on the query string.
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ url, fetch }) => {
	const seed = parseSeed(url.searchParams.get('game'));
	if (!seed) redirect(307, `${url.pathname}?game=${newSeed()}`);
	return { meta: await loadMeta(fetch), seed };
};
