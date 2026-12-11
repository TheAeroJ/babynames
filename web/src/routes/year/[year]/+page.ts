import { error } from '@sveltejs/kit';
import { loadMeta, loadYear } from '#lib/data.ts';
import type { PageLoad } from './$types';

// These pages are prerendered (the setting is inherited from +layout.ts). The build finds
// all 144 of them by following links, starting from /year, which links to every year.
export const load: PageLoad = async ({ params, fetch }) => {
	const meta = await loadMeta(fetch);
	const year = Number(params.year);
	if (!Number.isInteger(year) || year < meta.years[0] || year > meta.years[1]) {
		error(404, `There's no data for ${params.year}. Years ${meta.years[0]}–${meta.years[1]} are available.`);
	}
	return { meta, summary: await loadYear(fetch, year) };
};
