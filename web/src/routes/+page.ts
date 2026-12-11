import { loadMeta, loadYear } from '#lib/data.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const meta = await loadMeta(fetch);
	return { meta, latest: await loadYear(fetch, meta.years[1]) };
};
