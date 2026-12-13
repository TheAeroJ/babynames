import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

/** Open a page and wait until the service worker has saved the app and taken charge. */
async function install(page: Page, path = '/') {
	await page.goto(path);
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (!navigator.serviceWorker.controller) {
			await new Promise((done) =>
				navigator.serviceWorker.addEventListener('controllerchange', done, { once: true })
			);
		}
	});
}

test('visited names and the main pages work offline', async ({ page, context }) => {
	await install(page);
	await page.goto('/name/Hazel');
	await expect(page.getByRole('slider', { name: /by year/ })).toBeVisible();
	await page.goto('/year/1990');

	await context.setOffline(true);
	await page.goto('/name/Hazel?m=rank');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hazel');
	await expect(page.getByRole('slider', { name: /Rank by year/ })).toBeVisible();
	await page.goto('/year/1990');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('1990');

	// Never opened, but saved along with the app.
	await page.goto('/race');
	await expect(page.locator('.bar:not(.out)')).toHaveCount(10);
	await page.getByRole('link', { name: 'Discover' }).click();
	await expect(page.getByRole('heading', { name: 'Names that switched sides' })).toBeVisible();
	await page.goto('/play/decade?game=42');
	await expect(page.locator('.clues li')).toHaveCount(5);
});

test('something not saved says so, and works again once back online', async ({ page, context }) => {
	await install(page);
	await context.setOffline(true);
	await page.goto('/name/Zelda');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're offline");
	await context.setOffline(false);
	await page.reload();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Zelda');
});

test('a data update replaces the saved files', async ({ page }) => {
	await install(page, '/name/Hazel');
	const saved = () =>
		page.evaluate(async () => {
			const data = await caches.open('data');
			return (await data.keys()).map((request) => new URL(request.url).search).filter(Boolean);
		});
	// Pretend these were left over from an older version of the data.
	await page.evaluate(async () => {
		const data = await caches.open('data');
		await data.put('/data/names/ha.json?v=old', new Response('{}'));
	});
	expect(await saved()).toContain('?v=old');
	await page.reload();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hazel');
	await expect.poll(saved).not.toContain('?v=old');
	expect((await saved()).length).toBeGreaterThan(0);
});
