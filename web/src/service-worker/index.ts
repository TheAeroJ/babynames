// The service worker: a script the browser keeps running beside the site, between the pages and
// the network. It saves copies of what's been loaded, so the site opens instantly on a repeat
// visit and what you've already looked at still works without a connection.
//
// SvelteKit finds this file by its name, builds it to /service-worker.js, and registers it.
// Browsers only allow service workers over HTTPS (or on localhost). Anywhere else the site works
// as usual, just without this.
//
// What happens to each kind of request:
//   build files, data    saved copy first. Their URLs change whenever their content does, so a
//                        saved copy is never out of date.
//   pages, meta.json     network first, so updates show up at once. The saved copy is used if
//                        the network fails or takes longer than PATIENCE.

import { version } from '$app/env';
import { immutable } from '$app/manifest';
import { self } from '$app/service-worker';

// Everything is relative to this script's folder, which is the site's base path.
const base = new URL('./', self.location.href);
const at = (path: string) => new URL(path.replace(/^\//, ''), base).href;

/** Build files and pages. There's a fresh one for every build of the site. */
const APP = `app-${version}`;
/** Data files. Kept between builds, since most builds don't change the data. */
const DATA = 'data';
/** Search and data files someone browses a lot add up, so the oldest are dropped. */
const MAX_DATA_FILES = 400;
const PATIENCE = 4000;
/**
 * Servers may add a Vary header, which makes a saved copy match only requests with the same
 * headers as the original. Our files are the same for everyone, so one copy does for all.
 */
const ANY = { ignoreVary: true };

/**
 * An almost empty page that can draw any address in the browser. It's the file 200.html (see
 * vite.config.ts), but not every server gives it out by that name. /compare always gets it.
 */
const SHELL = at('compare');
const PAGES = ['', 'discover', 'year', 'play', 'about'].map(at);
const META = at('data/meta.json');

self.addEventListener('install', (event) => {
	event.waitUntil(install());
});

self.addEventListener('activate', (event) => {
	event.waitUntil(activate());
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== 'GET' || !url.href.startsWith(base.href)) return; // not ours
	const path = url.pathname.slice(base.pathname.length);

	if (request.mode === 'navigate') event.respondWith(page(request, url));
	else if (url.href === META) event.respondWith(meta(request));
	else if (path.startsWith('_app/immutable/')) event.respondWith(savedFirst(request, APP));
	else if (path.startsWith('data/') && url.searchParams.has('v')) {
		event.respondWith(savedFirst(request, DATA));
	}
	// Anything else goes to the network as if this script weren't here.
});

/** Save everything needed to open the site offline. If any of it fails, the browser tries again later. */
async function install() {
	const app = await caches.open(APP);
	await app.addAll([SHELL, ...PAGES, ...immutable.map((file) => at(file.path))]);
	// Also the small data files behind the pages above, but the site can do without them.
	await saveStarterData().catch(() => {});
	// Take over from an older version now, rather than when every tab has been closed.
	await self.skipWaiting();
}

async function saveStarterData() {
	const response = await fetch(META, { cache: 'no-cache' });
	if (!isUsable(response)) return;
	const data = await caches.open(DATA);
	await data.put(META, response.clone());
	const { version: v, years } = await response.json();
	const files = ['stories', 'race', 'games/decade', 'letters/last-n', `years/${years[1]}`];
	await data.addAll(files.map((file) => at(`data/${file}.json?v=${v}`)));
}

async function activate() {
	for (const name of await caches.keys()) {
		if (name.startsWith('app-') && name !== APP) await caches.delete(name);
	}
	await self.clients.claim(); // look after tabs that were opened before this was installed
}

/**
 * Whether a response is really what was asked for. A sign-in page shown in front of the site
 * answers every request with a redirect to itself, and saving that would break the site.
 */
const isUsable = (response: Response) =>
	response.ok && !response.redirected && response.type === 'basic';

async function savedFirst(request: Request, cacheName: string): Promise<Response> {
	const cache = await caches.open(cacheName);
	const saved = await cache.match(request, ANY);
	if (saved) return saved;
	const response = await fetch(request);
	if (isUsable(response)) {
		await cache.put(request, response.clone()).catch(() => {}); // the disk may be full
		if (cacheName === DATA) await trim(cache);
	}
	return response;
}

async function trim(cache: Cache) {
	const keys = await cache.keys(); // oldest first
	const extra = keys.length - MAX_DATA_FILES;
	for (const key of keys.filter((k) => k.url !== META).slice(0, Math.max(0, extra)))
		await cache.delete(key, ANY);
}

/**
 * Whether the site itself seems to be gone, and something in front of it is answering instead.
 * The site never gives a 404 for a page: unknown addresses get the shell, which explains. Other
 * refusals, such as needing to sign in, are left alone so the visitor sees them.
 */
const isMissing = (response: Response) => response.status === 404 || response.status >= 500;

/** The network's answer, unless it fails or is slow and there's a saved one to use instead. */
async function networkFirst(
	request: Request,
	saved: Promise<Response | undefined>
): Promise<Response> {
	const network = fetch(request);
	const slow = new Promise<undefined>((resolve) => setTimeout(resolve, PATIENCE));
	try {
		const first = await Promise.race([network, slow]);
		if (first && !isMissing(first)) return first;
	} catch {
		// No connection.
	}
	const fallback = await saved;
	if (!fallback) return network;
	network.catch(() => {}); // nobody is waiting for it anymore
	return fallback;
}

async function page(request: Request, url: URL): Promise<Response> {
	const app = await caches.open(APP);
	const key = url.origin + url.pathname; // a page is the same file whatever its ?options are
	const saved = app.match(key, ANY).then((found) => found ?? app.match(SHELL, ANY));
	const response = await networkFirst(request, saved);
	// Keep pages as they're visited, such as /year/1990. Name pages are all the shell, saved already.
	if (isUsable(response) && url.pathname.startsWith(new URL('year/', base).pathname)) {
		await app.put(key, response.clone()).catch(() => {});
	}
	return response;
}

async function meta(request: Request): Promise<Response> {
	const data = await caches.open(DATA);
	const response = await networkFirst(request, data.match(META, ANY));
	if (isUsable(response)) {
		const { version: v } = await response.clone().json();
		await data.put(META, response.clone());
		// Data files from before an update will never be asked for again.
		for (const key of await data.keys()) {
			const old = new URL(key.url).searchParams.get('v');
			if (old && old !== v) await data.delete(key, ANY);
		}
	}
	return response;
}
