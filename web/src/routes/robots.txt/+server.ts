import { SITE_URL } from '$app/env/public';
import type { RequestHandler } from './$types';

export const prerender = true;

export const GET: RequestHandler = () => {
	const sitemap = SITE_URL ? `\nSitemap: ${SITE_URL}/sitemap.xml\n` : '';
	return new Response(`User-agent: *\nDisallow:\n${sitemap}`, {
		headers: { 'content-type': 'text/plain' }
	});
};
