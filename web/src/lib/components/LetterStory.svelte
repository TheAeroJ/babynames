<!-- The share of babies whose name starts or ends with a letter, for any letter. -->
<script lang="ts">
	import LineChart from './LineChart.svelte';
	import { formatTenths } from '#lib/format.ts';
	import { FULL_RECORDS_FROM } from '#lib/names.ts';
	import { SEX_LABEL, SEXES, type Sex, type Stories } from '#lib/types.ts';
	import { parseLetter, updateQuery, type LetterChoice } from '#lib/url.ts';
	import { page } from '$app/state';
	import { onMount } from 'svelte';

	let { letters, firstYear }: { letters: Stories['letters']; firstYear: number } = $props();

	const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('');
	const DEFAULT: LetterChoice = { end: 'last', letter: 'n' };
	let choice = $state(DEFAULT);

	// SVELTE(KIT): this page is turned into HTML at build time, when nobody has asked for a
	// particular letter yet, so the URL's ?letter= can only be read once it runs in a browser.
	// `onMount` runs then, and never during the build.
	onMount(() => {
		choice = parseLetter(page.url.searchParams.get('letter')) ?? DEFAULT;
	});

	function choose(change: Partial<LetterChoice>) {
		choice = { ...choice, ...change };
		updateQuery(page.url, { letter: `${choice.end}-${choice.letter}` });
	}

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
		return { share: formatTenths(most), year: firstYear + values.indexOf(most) };
	}
	let girls = $derived(peak('F'));
	let boys = $derived(peak('M'));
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
				{#each alphabet as letter (letter)}<option value={letter}>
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
	/>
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
	p {
		margin: 0.6rem 0 1rem;
	}
</style>
