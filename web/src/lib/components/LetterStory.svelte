<!-- The share of babies whose name starts or ends with a letter, for any letter. -->
<script lang="ts">
	import LetterNames from './LetterNames.svelte';
	import LineChart from './LineChart.svelte';
	import { loadLetterNames } from '#lib/data.ts';
	import { formatTenths } from '#lib/format.ts';
	import { FULL_RECORDS_FROM } from '#lib/names.ts';
	import { SEX_LABEL, SEXES, type Sex, type Stories } from '#lib/types.ts';
	import { parseLetter, parseYear, updateQuery, type LetterChoice } from '#lib/url.ts';
	import { page } from '$app/state';
	import { onMount } from 'svelte';

	let { letters, years }: { letters: Stories['letters']; years: [number, number] } = $props();

	let [firstYear, lastYear] = $derived(years);
	const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('');
	const MIN_SHARE = 20; // babies per 1,000
	const DEFAULT: LetterChoice = { end: 'last', letter: 'n' };
	// Where to go when the chosen letter is too rare at the other end of names.
	const FALLBACK = { first: 'j', last: 'n' };
	let choice = $state(DEFAULT);
	/** The year whose names are listed, or null for each sex's own peak year. */
	let year: number | null = $state(null);
	let inBrowser = $state(false);

	/** Whether the letter ever reached MIN_SHARE of girls or of boys. Below that, there's no story to see. */
	const isCommon = ({ end, letter }: LetterChoice) =>
		SEXES.some((sex) => Math.max(...letters[end][sex][letter]) >= MIN_SHARE);
	let rare = $derived(alphabet.filter((letter) => !isCommon({ end: choice.end, letter })));

	// SVELTE(KIT): this page is turned into HTML at build time, when nobody has asked for a
	// particular letter yet, so the URL's ?letter= can only be read once it runs in a browser.
	// `onMount` runs then, and never during the build.
	onMount(() => {
		const asked = parseLetter(page.url.searchParams.get('letter'));
		if (asked && isCommon(asked)) choice = asked;
		year = parseYear(page.url.searchParams.get('year'), years);
		inBrowser = true;
	});

	function choose(change: Partial<LetterChoice>) {
		const next = { ...choice, ...change };
		choice = isCommon(next) ? next : { ...next, letter: FALLBACK[next.end] };
		updateQuery(page.url, { letter: `${choice.end}-${choice.letter}` });
	}

	function pickYear(picked: number | null) {
		year = picked;
		updateQuery(page.url, { year: picked === null ? null : String(picked) });
	}

	// SVELTE: a $derived can hold a promise, for an {#await} block to wait on. A new letter means
	// a new file and so a new promise; a new year uses the same one, so nothing reloads.
	let names = $derived(inBrowser ? loadLetterNames(fetch, choice.end, choice.letter) : null);
	let yearOptions = $derived(
		Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i)
	);

	let lines = $derived(
		SEXES.map((sex) => ({
			key: sex,
			label: SEX_LABEL[sex],
			color: `var(--sex-${sex})`,
			values: letters[choice.end][sex][choice.letter]
		}))
	);
	function peak(sex: Sex) {
		const values = letters[choice.end][sex][choice.letter];
		const most = Math.max(...values);
		return { most, share: formatTenths(most), year: firstYear + values.indexOf(most) };
	}
	let girls = $derived(peak('F'));
	let boys = $derived(peak('M'));
	// Stepping back or forward from "peak years" starts at the higher of the two peaks.
	let current = $derived(year ?? (girls.most > boys.most ? girls.year : boys.year));
</script>

<div class="card">
	<div class="controls">
		<label>
			Names that
			<select bind:value={() => choice.end, (end) => choose({ end })}>
				<option value="first">start</option>
				<option value="last">end</option>
			</select>
		</label>
		<label>
			with
			<select aria-label="Letter" bind:value={() => choice.letter, (letter) => choose({ letter })}>
				{#each alphabet as letter (letter)}<option value={letter} disabled={rare.includes(letter)}>
						{letter.toUpperCase()}
					</option>{/each}
			</select>
		</label>
	</div>
	<p class="muted" aria-live="polite">
		Peaked at {girls.share} of girls in {girls.year} and {boys.share} of boys in {boys.year}.
	</p>
	<LineChart
		series={lines}
		x0={firstYear}
		format={formatTenths}
		valueLabel="Share of babies"
		shade={{ before: FULL_RECORDS_FROM, label: 'Partial records' }}
		marked={year}
		onpick={pickYear}
	/>

	<div class="names">
		<div class="controls">
			<label>
				The names in
				<select bind:value={() => year, pickYear}>
					<option value={null}>peak years</option>
					{#each yearOptions as y (y)}<option value={y}>{y}</option>{/each}
				</select>
			</label>
			<button
				type="button"
				aria-label="Previous year"
				disabled={current <= firstYear}
				onclick={() => pickYear(current - 1)}
			>
				←
			</button>
			<button
				type="button"
				aria-label="Next year"
				disabled={current >= lastYear}
				onclick={() => pickYear(current + 1)}
			>
				→
			</button>
			<span class="hint muted">or pick a year on the chart</span>
		</div>
		{#await names}
			<p class="muted">Loading names…</p>
		{:then found}
			{#if found}
				{#each SEXES as sex (sex)}
					{@const top = sex === 'F' ? girls : boys}
					{@const shown = year ?? top.year}
					<LetterNames
						{sex}
						names={found[sex]}
						year={shown}
						{firstYear}
						share={letters[choice.end][sex][choice.letter][shown - firstYear]}
						isPeak={shown === top.year}
					/>
				{/each}
			{/if}
		{:catch}
			<p class="muted">
				The names didn't load. Pick another letter, or reload the page to try again.
			</p>
		{/await}
	</div>
	<p class="note muted">
		{rare.map((letter) => letter.toUpperCase()).join(', ')} can't be picked: in no year did names that
		{choice.end === 'first' ? 'start' : 'end'} with them reach {formatTenths(MIN_SHARE)} of girls or of
		boys.
	</p>
</div>

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		font-weight: 600;
	}
	select {
		padding: 0.35rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
	}
	button {
		width: 2.2rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.names {
		/* Room for both lists, so the page doesn't jump while a letter's names load. */
		min-height: 17rem;
		margin-top: 1.25rem;
		padding-top: 1.25rem;
		border-top: 1px solid var(--line);
	}
	.hint {
		align-self: center;
		font-size: 0.875rem;
		font-weight: 400;
	}
	p {
		margin: 0.6rem 0 1rem;
	}
	.note {
		margin-top: 1.25rem;
		margin-bottom: 0;
		font-size: 0.875rem;
	}
</style>
