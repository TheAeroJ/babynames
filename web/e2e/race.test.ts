import { expect, test } from '@playwright/test';

test('the race plays, pauses, and can be scrubbed', async ({ page }) => {
	await page.goto('/race?sex=M&from=1950&to=1960');
	const year = page.getByRole('slider', { name: 'Year' });
	await expect(year).toHaveValue('1950');
	await expect(year).toHaveAttribute('aria-valuetext', '1950: James first');
	const list = page.getByRole('list', { name: /^Top 10 in/ });
	await expect(list.getByRole('listitem')).toHaveCount(10);

	await page.getByLabel('Speed').selectOption('Fast');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect.poll(async () => Number(await year.inputValue())).toBeGreaterThan(1951);
	await page.getByRole('button', { name: 'Pause' }).click();
	const paused = await year.inputValue();
	await page.waitForTimeout(400);
	await expect(year).toHaveValue(paused);

	// It stops by itself at the end of the range, and can start over.
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
	await expect(year).toHaveValue('1969');
	await expect(list.getByRole('listitem').first()).toHaveText(/^Michael, /);
	await expect(page.getByText('Years at number one:')).toBeVisible();

	await year.focus();
	await year.press('Home');
	await expect(year).toHaveValue('1950');
	// Ten bars in view, biggest at the top.
	await expect(page.locator('.bar:not(.out)')).toHaveCount(10);
});

test('the race settings are kept in the URL', async ({ page }) => {
	await page.goto('/year');
	await page.getByRole('link', { name: /top 10 race/ }).click();
	const year = page.getByRole('slider', { name: 'Year' });
	await expect(year).toHaveValue('1880');
	await page.getByLabel('From decade').selectOption('1990s');
	await expect(page).toHaveURL(/from=1990&to=2020/);
	await expect(year).toHaveValue('1990');
	// An end before the start takes the start with it.
	await page.getByLabel('To decade').selectOption('1940s');
	await expect(page).toHaveURL(/from=1940&to=1940/);

	await expect(year).toHaveValue('1940');

	// Switching sex keeps the year.
	await year.fill('1945');
	await page.getByLabel('Names', { exact: true }).selectOption('Male');
	await expect(page).toHaveURL(/sex=M/);
	await expect(year).toHaveValue('1945');
	await expect(year).toHaveAttribute('aria-valuetext', '1945: James first');
});

test('with reduced motion, the race moves one whole year at a time', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/race?from=1940&to=1940');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible({ timeout: 10_000 });
	expect(
		await page
			.locator('.bar')
			.first()
			.evaluate((el) => getComputedStyle(el).transitionDuration)
	).toBe('0s');
});

test('the race shows a choice of numbers, with the biggest mover in bold', async ({ page }) => {
	// 1946: births jumped by a fifth. Robert kept his share, so it's the number of babies that moved.
	await page.goto('/race?sex=M&from=1940&to=1940');
	const year = page.getByRole('slider', { name: 'Year' });
	await year.fill('1946');
	const first = page
		.getByRole('list', { name: /^Top 10 in/ })
		.getByRole('listitem')
		.first();
	await expect(first).toHaveText(/^James, \d\.\d\d%, 87,\d{3} babies, [\d,]+ per million$/);
	const numbers = (name: string) =>
		page
			.locator('.bar')
			.filter({ has: page.getByText(name, { exact: true }) })
			.locator('.track > .num');
	const count = numbers('Robert').locator('span:not(.dot)').nth(1);
	await expect(count).toHaveText(/^84,\d{3}$/);
	await expect(numbers('Robert').locator('.moved')).toHaveText((await count.textContent())!);
	await expect(page.getByText(/marks what changed most/)).toBeVisible();

	// With only shares showing, there's nothing to tell apart.
	await page.getByRole('checkbox', { name: 'Babies', exact: true }).uncheck();
	await expect(page).toHaveURL(/show=percent\.perMillion/);
	await expect(page.locator('.moved')).toHaveCount(0);
	await page.getByRole('checkbox', { name: 'Per million births' }).uncheck();
	await expect(first).toHaveText(/^James, \d\.\d\d%$/);
	await expect(page.getByRole('checkbox', { name: '% of babies' })).toBeDisabled();
	await page.reload();
	await expect(first).toHaveText(/^James, \d\.\d\d%$/);
});
