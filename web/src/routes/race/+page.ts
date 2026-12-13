import { loadMeta, loadRace } from '#lib/data.ts';
import type { PageLoad } from './$types';

// What's shown depends on the query string, which isn't known at build time.
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ fetch }) => {
	const [meta, race] = await Promise.all([loadMeta(fetch), loadRace(fetch)]);
	return { meta, race };
};
