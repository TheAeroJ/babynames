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

test('text typed before the page has started up still gets suggestions', async ({ page }) => {
	// Hold back the scripts, so the typing lands on the plain prerendered HTML.
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/_app/**/*.js', async (route) => {
		await held;
		await route.continue();
	});
	await page.goto('/', { waitUntil: 'commit' });
	await page.getByRole('combobox', { name: 'Search for a name' }).pressSequentially('jennif');
	release();
	const list = page.getByRole('listbox', { name: 'Matching names' });
	await expect(list.getByRole('option').first()).toContainText('Jennifer');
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

test('a name shows its other spellings and can chart them together', async ({ page }) => {
	await page.goto('/name/Aidan');
	const spellings = page.getByRole('region', { name: 'Spellings' });
	await expect(spellings.getByRole('link', { name: /^Aiden / })).toBeVisible();
	await expect(spellings.getByRole('link', { name: /^Aidan / })).toHaveAttribute('aria-current', 'page');

	const combine = page.getByRole('checkbox', { name: 'Combine all spellings' });
	await combine.check();
	await expect(page).toHaveURL(/\?all=1$/);
	await expect(page.getByText(/Showing \d+ spellings together/)).toBeVisible();
	await page.reload();
	await expect(combine).toBeChecked();

	// Another spelling opens on its own, not combined.
	await spellings.getByRole('link', { name: /^Ayden / }).click();
	await expect(page).toHaveURL(/\/name\/Ayden$/);
	await expect(combine).not.toBeChecked();
});

test('a name without variants has no spellings section', async ({ page }) => {
	await page.goto('/name/Christop');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Christop');
	await expect(page.getByRole('checkbox', { name: 'Combine all spellings' })).toHaveCount(0);
});

test('the biggest risers are real changes, shown as a share of births', async ({ page }) => {
	await page.goto('/year/1925');
	const male = page.locator('section', { has: page.getByRole('heading', { name: 'Biggest risers' }) }).nth(1);
	const billy = male.getByRole('listitem').filter({ hasText: 'Billy' });
	await expect(billy).toContainText('+31%');
	await expect(male.getByRole('link', { name: 'Eddy', exact: true })).toHaveCount(0);
});

test('names cut short in the records are not listed as new', async ({ page }) => {
	await page.goto('/year/1989');
	await expect(page.getByRole('heading', { name: 'New this year' })).toHaveCount(2);
	await expect(page.getByRole('link', { name: 'Christop', exact: true })).toHaveCount(0);
	// The name itself is still there to look up, as the source has it.
	await page.goto('/name/Christop');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Christop');
});

test('a year list expands to every name, filters, and survives going back', async ({ page }) => {
	await page.goto('/year/2025', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'All 17,297' }).click();
	const list = page.getByRole('region', { name: 'All female names of 2025' });
	await expect(list.getByRole('link').first()).toHaveText('Olivia');
	// Only the rows in view are in the page, but scrolling reaches the very last one.
	expect(await list.getByRole('listitem').count()).toBeLessThan(80);
	await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
	await expect(list.getByRole('listitem').last()).toContainText('17,297');
	// ...and it isn't cut off below the end of the box.
	const [box, last] = await Promise.all([list.boundingBox(), list.getByRole('listitem').last().boundingBox()]);
	expect(last!.y + last!.height).toBeLessThanOrEqual(box!.y + box!.height + 1);

	await page.getByRole('searchbox', { name: 'Filter female names' }).fill('oliv');
	await expect(list.getByRole('link').first()).toHaveText('Olivia');
	await expect(list.getByRole('link').nth(1)).toHaveText(/oliv/i);
	await page.getByRole('searchbox', { name: 'Filter female names' }).fill('');
	await list.evaluate((el) => (el.scrollTop = 36 * 5000));
	const link = list.getByRole('listitem').filter({ hasText: '5,003' }).getByRole('link');
	const name = await link.innerText();
	await link.click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
	await page.goBack();
	await expect(list.getByRole('link', { name, exact: true })).toBeVisible();
	expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(36 * 4900);

	// The expanded view carries over to the next year.
	await page.getByRole('link', { name: '← 2024' }).click();
	await expect(page.getByRole('region', { name: 'All female names of 2024' })).toBeVisible();
});

test('a year list that fails to load can be retried', async ({ page }) => {
	await page.route('**/data/years/1950-M.json*', (route) => route.abort());
	await page.goto('/year/1950', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: /^All 4,/ }).click();
	await expect(page.getByText("The full list didn't load.")).toBeVisible();
	await page.unroute('**/data/years/1950-M.json*');
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByRole('region', { name: 'All male names of 1950' })).toBeVisible();
});

test('a year outside the data shows a 404 message', async ({ page }) => {
	await page.goto('/year/1700');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});

test('a name page labels the trend and lists names with similar histories', async ({ page }) => {
	await page.goto('/name/Jennifer');
	await expect(page.getByText('Of its era', { exact: true })).toBeVisible();
	await expect(page.getByText(/heyday in the mid-1970s/)).toBeVisible();

	const similar = page.getByRole('region', { name: 'Similar histories' });
	await expect(similar.getByRole('link', { name: 'Heather' })).toBeVisible();
	await similar.getByRole('link', { name: /on one chart/ }).click();
	await expect(page).toHaveURL(/\/compare\?n=Jennifer-F-0,/);
	await expect(page.locator('.legend li')).toHaveCount(6);

	await page.goto('/name/Leslie');
	await expect(page.getByText(/mostly to boys until the .*, and mostly to girls since/)).toBeVisible();
});

test('charts and year pages explain incomplete early records and gaps', async ({ page }) => {
	const early = page.getByText(/Before 1937 \(shaded\)/);
	const gaps = page.getByText(/Breaks in a line/);
	await page.goto('/name/Gertrude');
	await expect(early).toBeVisible();
	await expect(gaps).toBeVisible();
	await page.goto('/name/Khaleesi'); // first listed in 2011, and every year since
	await expect(page.getByRole('slider', { name: /by year/ })).toBeVisible();
	await expect(early).toHaveCount(0);
	await expect(gaps).toHaveCount(0);

	const note = page.getByText(/Records from before 1937 are incomplete/);
	await page.goto('/year/1920');
	await expect(note).toBeVisible();
	await page.goto('/year/1950');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('1950');
	await expect(note).toHaveCount(0);
});

test('the discover page tells its stories and links to names', async ({ page }) => {
	const response = await page.goto('/discover');
	expect(await response!.text()).toContain('Names that switched sides'); // prerendered
	await expect(page.getByRole('heading', { level: 2 })).toHaveCount(7);

	const fads = page.getByRole('region', { name: 'Here today, gone tomorrow' });
	await expect(fads.getByRole('listitem')).toHaveCount(10);
	await fads.getByRole('link', { name: /on one chart/ }).click();
	await expect(page).toHaveURL(/\/compare\?n=Dewey-M-0,/);
	await expect(page.locator('.legend li')).toHaveCount(6);
	await page.goBack();
	await fads.getByRole('link', { name: 'Shirley' }).click();
	await expect(page).toHaveURL(/\/name\/Shirley$/);
});

test('the letter chart follows the chosen letter and keeps it in the URL', async ({ page }) => {
	await page.goto('/discover');
	const letters = page.getByRole('region', { name: 'Every generation has its letters' });
	await expect(letters.getByText(/36\.4% of boys in 2011/)).toBeVisible();
	// Retried, because a choice made before the page has started up has no effect.
	await expect(async () => {
		await letters.getByLabel('Letter', { exact: true }).selectOption('a');
		await expect(page).toHaveURL(/\?letter=last-a$/, { timeout: 500 });
	}).toPass();
	await expect(letters.getByText(/% of girls in/)).not.toContainText('36.4% of boys in 2011');
	await letters.getByLabel('Names that').selectOption('first');
	await expect(page).toHaveURL(/\?letter=first-a$/);
	await page.reload();
	await expect(letters.getByLabel('Names that')).toHaveValue('first');
	await expect(letters.getByLabel('Letter', { exact: true })).toHaveValue('a');
});

test('letters too rare to chart cannot be picked', async ({ page }) => {
	await page.goto('/discover?letter=first-j');
	const letters = page.getByRole('region', { name: 'Every generation has its letters' });
	const letter = letters.getByLabel('Letter', { exact: true });
	const note = letters.getByText(/can't be picked/);
	await expect(letter).toHaveValue('j');
	await expect(letter.locator('option:disabled')).toHaveText(['Q', 'U', 'X', 'Y', 'Z']);
	await expect(note).toContainText('names that start with them reach 2%');

	// Hardly any names end in J, so switching ends moves to a letter that can be shown.
	await letters.getByLabel('Names that').selectOption('last');
	await expect(letter).toHaveValue('n');
	await expect(page).toHaveURL(/\?letter=last-n$/);
	await expect(note).toContainText('C, F, G, J, P, Q, U, V, X, Z');

	await page.goto('/discover?letter=last-q'); // an old or hand-typed link
	await expect(letter).toHaveValue('n');
});

test('the letter chart lists the names behind a letter, for any year', async ({ page }) => {
	await page.goto('/discover');
	const letters = page.getByRole('region', { name: 'Every generation has its letters' });
	const boys = letters.getByRole('region', { name: 'Boys' });
	const girls = letters.getByRole('region', { name: 'Girls' });
	await expect(boys.getByRole('heading')).toContainText('Boys in 2011, the peak');
	await expect(boys.getByRole('link')).toHaveCount(8);
	await expect(boys.getByRole('link').first()).toHaveText('Mason');
	await expect(boys.getByText('4,816 other names')).toBeVisible();
	await expect(girls.getByRole('heading')).toContainText('Girls in 1946, the peak');

	await letters.getByRole('button', { name: 'Next year' }).click();
	await expect(page).toHaveURL(/year=2012/);
	await expect(girls.getByRole('heading')).toContainText('Girls in 2012');

	// Picking on the chart: with the mouse or a finger, then with the keyboard.
	const chart = letters.getByRole('slider');
	await chart.click({ position: { x: 100, y: 100 } });
	await expect(page).toHaveURL(/year=(18|19)\d\d/);
	await chart.focus();
	await chart.press('Home');
	await chart.press('Enter');
	await expect(page).toHaveURL(/year=1880/);
	await expect(boys.getByRole('link').first()).toHaveText('John');

	await page.reload();
	await expect(boys.getByRole('heading')).toContainText('Boys in 1880');
	await letters.getByLabel('The names in').selectOption({ label: 'peak years' });
	await expect(page).not.toHaveURL(/year=/);
	await boys.getByRole('link', { name: 'Mason' }).click();
	await expect(page).toHaveURL(/\/name\/Mason$/);
});

test('compare can chart all spellings of a name as one line', async ({ page }) => {
	await page.goto('/compare?n=Aiden-M-0,Aidan-M-1,Mary-F-2,Christop-M-3');
	const names = page.getByRole('list', { name: 'Names on the chart' });
	const aiden = names.getByRole('button', { name: 'All spellings of Aiden (M)' });
	await expect(aiden).toHaveAttribute('aria-pressed', 'false');
	// Christop has no other spellings, so there's nothing to switch.
	await expect(names.getByRole('button', { name: 'All spellings of Christop (M)' })).toHaveCount(0);

	await aiden.click();
	await expect(page).toHaveURL(/Aiden-M-0-all/);
	await expect(aiden).toHaveAttribute('aria-pressed', 'true');
	const row = page.locator('tbody tr').filter({ hasText: 'Aiden+ (M)' }).last();
	await expect(row).toContainText(/\d+ spellings/);
	await expect(page.getByText(/means all of a name's spellings/)).toBeVisible();

	// Aidan is in the same family, so it can't be switched to the same line.
	await names.getByRole('button', { name: 'All spellings of Aidan (M)' }).click();
	await expect(page.getByText('All spellings of Aidan already on the chart.')).toBeVisible();
	await expect(page).not.toHaveURL(/Aidan-M-1-all/);

	await page.reload();
	await aiden.click();
	await expect(page).not.toHaveURL(/-all/);
});

test('comparing from a combined name page keeps all its spellings', async ({ page }) => {
	await page.goto('/name/Aidan?all=1');
	await page.getByRole('link', { name: /Compare Aidan with other names/ }).click();
	await expect(page).toHaveURL(/n=Aidan-M-0-all$/);
	await expect(page.getByRole('button', { name: 'All spellings of Aidan (M)' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	// A name without a family is charted alone, even if the link asks for all spellings.
	await page.goto('/compare?n=Christop-M-0,Christop-M-1-all');
	await expect(page.getByRole('list', { name: 'Names on the chart' }).getByRole('listitem')).toHaveCount(1);
});

test('the footer credits the author and the data on every page', async ({ page }) => {
	for (const path of ['/', '/name/Mary']) {
		await page.goto(path);
		const footer = page.getByRole('contentinfo');
		await expect(footer).toContainText(/© 20\d\d Jared Miles/);
		await expect(footer.getByRole('link', { name: 'Photography' })).toHaveAttribute(
			'href',
			'https://www.jaredmilesphoto.com'
		);
		await expect(footer.getByRole('link', { name: 'LinkedIn' })).toBeVisible();
		await expect(footer.getByRole('link', { name: 'GitHub' })).toBeVisible();
		await expect(footer.getByRole('link', { name: 'About the data' })).toBeVisible();
	}
});
