import { expect, test } from '@playwright/test';

test('a name page makes a picture to save', async ({ page }) => {
	await page.goto('/name/Hazel');
	await page.getByRole('button', { name: 'Make a card' }).press('Enter');
	const dialog = page.getByRole('dialog', { name: 'A card for Hazel' });
	const picture = dialog.getByRole('img', {
		name: /^Hazel\. Once popular.*305,469 babies since 1880/
	});
	await expect(picture).toBeVisible();
	const size = await picture.evaluate(async (img: HTMLImageElement) => {
		await img.decode();
		return [img.naturalWidth, img.naturalHeight];
	});
	expect(size).toEqual([2400, 1260]);

	const saved = page.waitForEvent('download');
	await dialog.getByRole('link', { name: 'Save picture' }).click();
	expect((await saved).suggestedFilename()).toBe('hazel.png');

	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(page.getByRole('button', { name: 'Make a card' })).toBeFocused();
});

test('the card shows all spellings when the chart does', async ({ page }) => {
	await page.goto('/name/Aidan?all=1');
	await page.getByRole('button', { name: 'Make a card' }).click();
	await expect(
		page.getByRole('img', { name: /^Aidan\. All \d+ spellings together\./ })
	).toBeVisible();
});
