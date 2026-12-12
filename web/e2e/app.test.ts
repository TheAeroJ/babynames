import { expect, test } from '@playwright/test';

test('search from the home page opens a name', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText("What's your name?");
	const search = page.getByRole('combobox', { name: 'Search for a name' });
	await search.fill('jennif');
	await expect(page.getByRole('option').first()).toContainText('Jennifer');
	await search.press('Enter');
	await expect(page).toHaveURL(/\/name\/Jennifer$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jennifer');
	await expect(page.getByRole('slider', { name: /by year/ })).toBeVisible();
});

test('a suggestion can be picked by tapping or clicking it', async ({ page, hasTouch }) => {
	await page.goto('/');
	await page.getByRole('combobox', { name: 'Search for a name' }).pressSequentially('jennif');
	const option = page.getByRole('option').filter({ hasText: 'Jennifer' }).first();
	if (hasTouch) await option.tap();
	else await option.click({ delay: 100 }); // a human-length press
	await expect(page).toHaveURL(/\/name\/Jennifer$/);
});

test('suggestions survive dismissing the phone keyboard', async ({ page, hasTouch }) => {
	test.skip(!hasTouch, 'phones only');
	await page.goto('/');
	const search = page.getByRole('combobox', { name: 'Search for a name' });
	await search.pressSequentially('jennif');
	await expect(page.getByRole('listbox', { name: 'Matching names' })).toBeVisible();
	await search.blur(); // what dismissing the on-screen keyboard does
	await page.getByRole('option').filter({ hasText: 'Jennifer' }).first().tap();
	await expect(page).toHaveURL(/\/name\/Jennifer$/);
});

test('suggestions are scrolled above the phone keyboard', async ({ page, hasTouch }) => {
	test.skip(!hasTouch, 'phones only');
	await page.goto('/');
	// Emulators have no keyboard, so shrink the window to the space one would leave.
	await page.setViewportSize({ width: page.viewportSize()!.width, height: 330 });
	await page.getByRole('combobox', { name: 'Search for a name' }).pressSequentially('jennif');
	await expect(page.getByRole('option').nth(3)).toBeInViewport({ ratio: 1 });
});

test('suggestions close on a press outside or when focus moves on', async ({ page }) => {
	await page.goto('/');
	const search = page.getByRole('combobox', { name: 'Search for a name' });
	const list = page.getByRole('listbox', { name: 'Matching names' });
	await search.pressSequentially('jennif');
	await expect(list).toBeVisible();
	await page.getByRole('heading', { level: 1 }).click();
	await expect(list).toBeHidden();
	await search.focus();
	await expect(list).toBeVisible();
	await page.getByRole('link', { name: 'Compare' }).first().focus();
	await expect(list).toBeHidden();
});

test('the chart metric is kept in the URL', async ({ page }) => {
	await page.goto('/name/Mary');
	await page.getByText('Rank', { exact: true }).click();
	await expect(page).toHaveURL(/\?m=rank$/);
	await page.reload();
	await expect(page.getByRole('radio', { name: 'Rank' })).toBeChecked();
});

test('the chart can be explored with the keyboard', async ({ page }) => {
	await page.goto('/name/Mary');
	const chart = page.getByRole('slider', { name: /by year/ });
	await chart.focus();
	await chart.press('Home');
	await expect(chart).toHaveAttribute('aria-valuenow', '1880');
	await expect(chart).toHaveAttribute('aria-valuetext', /^1880: Female .*, Male /);
	await chart.press('ArrowRight');
	await expect(chart).toHaveAttribute('aria-valuenow', '1881');
});

test('an unknown name suggests similar ones', async ({ page }) => {
	await page.goto('/name/Olivvia'); // not in the data
	await expect(page.getByRole('heading', { level: 1 })).toContainText('No babies named');
	await expect(page.getByRole('link', { name: 'Olivia', exact: true })).toBeVisible();
});

test('compare adds and removes names through the URL', async ({ page }) => {
	await page.goto('/compare?n=Mary-F-0');
	await expect(page.getByRole('list', { name: 'Names on the chart' }).getByRole('listitem')).toHaveCount(1);
	const add = page.getByRole('combobox', { name: 'Add a name' });
	await add.fill('Olivia');
	await add.press('Enter');
	await expect(page).toHaveURL(/n=Mary-F-0%2COlivia-F-1/);
	await page.getByRole('button', { name: 'Remove Mary (F)' }).click();
	await expect(page).toHaveURL(/n=Olivia-F-1$/);
	// Olivia keeps its color slot after Mary is removed.
	await expect(page.locator('tbody .key').first()).toHaveAttribute('style', /--series-2/);
});

test('year pages are prerendered and link between years', async ({ page }) => {
	await page.goto('/year/1990');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Baby names of 1990');
	const female = page.locator('section', { has: page.getByRole('heading', { name: 'Female' }) }).first();
	await expect(female.getByRole('link').first()).toHaveText('Jessica');
	await page.getByRole('link', { name: '1991 →' }).click();
	await expect(page).toHaveURL(/\/year\/1991$/);
});

test('a year outside the data shows a 404 message', async ({ page }) => {
	await page.goto('/year/1700');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});
