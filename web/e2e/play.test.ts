import { expect, test, type Page } from '@playwright/test';

test('Guess the Decade plays through, scores, and deals the same game to a friend', async ({
	page,
	context
}) => {
	await page.goto('/play');
	await page.getByRole('link', { name: 'Guess the Decade' }).click();
	await expect(page).toHaveURL(/\/play\/decade\?game=\d+$/); // a shareable game right away

	await page.goto('/play/decade?game=42');
	const clues = page.locator('.clues li');
	await expect(clues).toHaveCount(5);
	const dealt = await clues.allTextContents();

	let total = 0;
	for (let round = 1; round <= 5; round++) {
		await expect(page.getByText(`Round ${round} of 5`)).toBeVisible();
		await page.getByRole('button', { name: '1950s' }).click();
		const answer = page.getByRole('heading', { level: 2 });
		await expect(answer).toHaveText(/It was \d{4}\./);
		await expect(answer).toBeFocused();
		const [, year, points] = /It was (\d{4})\..*\+(\d+)/s.exec((await answer.textContent())!)!;
		const off = Math.abs(Math.floor(Number(year) / 10) * 10 - 1950) / 10;
		expect(Number(points)).toBe([100, 60, 30, 10][off] ?? 0);
		total += Number(points);
		if (round === 1) {
			await expect(page.getByRole('slider')).toBeVisible();
			// Leaving for a name's page and coming back keeps the game going.
			await clues.first().getByRole('link').click();
			await expect(page).toHaveURL(/\/name\//);
			await page.goBack();
			await expect(page).toHaveURL(/game=42$/);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Guess the Decade');
			await expect(page.getByRole('heading', { level: 2 })).toHaveText(/It was \d{4}\./);
		}
		await page.getByRole('button', { name: round < 5 ? 'Next round' : 'See your score' }).click();
	}
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(`You scored ${total} of 500`);

	// Refreshing keeps the result; a friend opening the link gets the same names from the start.
	await page.reload();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(`You scored ${total} of 500`);
	const friend = await context.newPage();
	await friend.goto('/play/decade?game=42');
	await expect(friend.locator('.clues li')).toHaveText(dealt);

	await page.goto('/play');
	if (total) await expect(page.getByText(`Your best: ${total} of 500`)).toBeVisible();
});

/** The two names on screen, the more common one first, according to that year's data. */
async function ranked(page: Page): Promise<string[]> {
	const question = page.getByRole('heading', { level: 2 });
	await expect(question).toHaveText(/Which name was given to more (girls|boys) in \d{4}/);
	const [, who, year] = /more (girls|boys) in (\d{4})/.exec((await question.textContent())!)!;
	const summary = await (await page.request.get(`/data/years/${year}.json`)).json();
	const order = summary.top[who === 'girls' ? 'F' : 'M'].map((row: [string]) => row[0]);
	const names = (await page.locator('.options strong').allTextContents()).map((n) => n.trim());
	return names.sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

test('Higher or Lower continues until a wrong answer', async ({ page }) => {
	await page.goto('/play/higher?game=7');
	for (let streak = 0; streak < 4; streak++) {
		const [higher] = await ranked(page);
		await page.getByRole('button', { name: higher, exact: true }).click();
		await expect(page.getByRole('status')).toHaveText('Right!');
		const next = page.getByRole('button', { name: 'Next' });
		await expect(next).toBeFocused();
		await next.press('Enter');
		await expect(page.locator('.options button').first()).toBeEnabled();
	}
	const [, lower] = await ranked(page);
	await page.getByRole('button', { name: lower, exact: true }).click();
	await expect(page.getByRole('status')).toContainText('You got 4 in a row');

	// A new game starts from nothing.
	await page.getByRole('link', { name: 'Play again' }).click();
	await expect(page).not.toHaveURL(/game=7$/);
	await expect(page.getByText('In a row: 0')).toBeVisible();
	await page.goto('/play');
	await expect(page.getByText('Your best: 4 in a row')).toBeVisible();
});

test('Higher or Lower can retry names that fail to load', async ({ page }) => {
	await page.route('**/data/years/**', (route) => route.abort());
	await page.goto('/play/higher?game=7');
	await expect(page.getByText("The next names didn't load.")).toBeVisible();
	await page.unroute('**/data/years/**');
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.locator('.options button')).toHaveCount(2);
});
