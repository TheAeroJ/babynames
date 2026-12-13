import { SITE_URL } from '$app/env/public';
import type { Handle } from '@sveltejs/kit/hooks';

// SVELTE(KIT): `handle` wraps the making of every page. This site has no server, so it only runs
// during the build. It fills in %site.meta% in app.html with what apps show when someone pastes
// a link. That can't go in a <svelte:head>, because name pages are drawn in the browser, and
// the programs that make link previews only read the HTML file.
export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%site.meta%', SITE_URL ? socialTags(SITE_URL) : '')
	});

const socialTags = (site: string) =>
	Object.entries({
		'og:site_name': 'Baby Names Explorer',
		'og:type': 'website',
		'og:title': 'Baby Names Explorer',
		'og:description':
			'See how any name rose and fell across more than 140 years of U.S. birth records.',
		'og:image': `${site}/og.png`,
		'og:image:width': '1200',
		'og:image:height': '630',
		'twitter:card': 'summary_large_image'
	})
		.map(([property, content]) => `<meta property="${property}" content="${content}" />`)
		.join('\n\t\t');
