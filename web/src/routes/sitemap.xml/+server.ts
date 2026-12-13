// SVELTE(KIT): +server.ts makes a file instead of a page. This one becomes sitemap.xml during
// the build, and tells search engines which pages there are.

import { loadMeta } from '#lib/data.ts';
import { yearList } from '#lib/names.ts';
import { SITE_URL } from '$app/env/public';
import type { RequestHandler } from './$types';

export const prerender = true;

export const GET: RequestHandler = async ({ fetch }) => {
	const meta = await loadMeta(fetch);
	const pages = ['', 'discover', 'year', 'race', 'play', 'compare', 'about'];
	const years = yearList(meta).map((year) => `year/${year}`);
	// The addresses must be complete, so there's nothing to list without knowing the site's own.
	const urls = SITE_URL
		? [...pages, ...years].map((path) => `<url><loc>${SITE_URL}/${path}</loc></url>`)
		: [];
	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
	return new Response(xml, { headers: { 'content-type': 'application/xml' } });
};
