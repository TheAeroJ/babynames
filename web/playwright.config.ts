import { defineConfig, devices } from '@playwright/test';

// By default the tests run against `vite preview` of the production build (run
// `npm run build` first). Set E2E_BASE_URL to test a deployed copy instead, e.g. the
// Docker container: E2E_BASE_URL=http://localhost:8080 npm run test:e2e
const external = process.env.E2E_BASE_URL;

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	reporter: 'list',
	// Requests made by a service worker can't be intercepted with page.route(), which some tests
	// rely on, so it's off except in offline.test.ts.
	use: { baseURL: external ?? 'http://localhost:4173', serviceWorkers: 'block' },
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } },
		{ name: 'mobile', use: { ...devices['Pixel 7'] } },
		// WebKit is the engine behind every iPhone browser.
		{ name: 'iphone', use: { ...devices['iPhone 15'] } }
	],
	webServer: external
		? undefined
		: {
				command: 'npm run preview -- --port 4173 --strictPort',
				port: 4173,
				reuseExistingServer: true
			}
});
