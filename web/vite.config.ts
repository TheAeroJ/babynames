import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

// Set BASE_PATH (e.g. "/names") to serve the site from a subpath. The Pangolin
// deployment uses its own subdomain, so the default is the root.
const base = (process.env.BASE_PATH ?? '') as '' | `/${string}`;

export default defineConfig({
	// The year in the footer's copyright line. Vite swaps the name for the number during the build,
	// so the saved HTML and the browser always agree on it.
	define: { __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()) },
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// adapter-static writes plain files to build/. Pages that are prerendered become
			// real HTML files; everything else (name and compare pages) is rendered in the
			// browser from the 200.html fallback page.
			adapter: adapter({ fallback: '200.html' }),
			// Absolute links to scripts and styles, because the service worker uses one saved page for
			// many addresses, and "./_app/..." would mean something different at each of them.
			paths: { base, relative: false }
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
