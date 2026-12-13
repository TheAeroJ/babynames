import { loadMeta, loadStories } from '#lib/data.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const [meta, stories] = await Promise.all([loadMeta(fetch), loadStories(fetch)]);
	return { meta, stories };
};
