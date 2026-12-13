<script lang="ts">
	import RaceChart from '#lib/components/RaceChart.svelte';
	import { decadeList } from '#lib/games.ts';
	import { FIGURES, parseFigures, parseRange, type Figure } from '#lib/race.ts';
	import { SEX_LABEL, SEXES, type Sex } from '#lib/types.ts';
	import { updateQuery } from '#lib/url.ts';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let [first, last] = $derived(data.meta.years);
	let decades = $derived(decadeList(data.meta.years));
	let sex: Sex = $derived(page.url.searchParams.get('sex') === 'M' ? 'M' : 'F');
	let range = $derived(
		parseRange(page.url.searchParams.get('from'), page.url.searchParams.get('to'), decades)
	);

	let show = $derived(parseFigures(page.url.searchParams.get('show')));
	const setShow = (figures: Figure[]) =>
		updateQuery(page.url, {
			show: figures.length === FIGURES.length ? null : figures.join('.')
		});

	// Moving one end past the other takes the other along, so the range is never backwards.
	const setFrom = (from: number) =>
		updateQuery(page.url, { from: String(from), to: String(Math.max(from, range.to)) });
	const setTo = (to: number) =>
		updateQuery(page.url, { from: String(Math.min(to, range.from)), to: String(to) });
</script>

<svelte:head>
	<title>Top 10 race · Baby Names Explorer</title>
</svelte:head>

<h1>The top 10 race</h1>
<p class="muted lede">Watch the most popular names overtake each other, year by year.</p>

<div class="settings">
	<label>
		Names
		<select aria-label="Names" bind:value={() => sex, (s) => updateQuery(page.url, { sex: s })}>
			{#each SEXES as s (s)}<option value={s}>{SEX_LABEL[s]}</option>{/each}
		</select>
	</label>
	<label>
		From
		<select aria-label="From decade" bind:value={() => range.from, setFrom}>
			{#each decades as d (d)}<option value={d}>{d}s</option>{/each}
		</select>
	</label>
	<label>
		to
		<select aria-label="To decade" bind:value={() => range.to, setTo}>
			{#each decades as d (d)}<option value={d}>{d}s</option>{/each}
		</select>
	</label>
</div>

<!-- A new range starts a new race, so {#key} builds a fresh chart for it. Switching sex doesn't:
     it carries on from the same year with the other names. -->
{#key `${range.from}-${range.to}`}
	<RaceChart
		years={data.race[sex]}
		totals={data.meta.totals[sex]}
		firstYear={first}
		from={Math.max(first, range.from)}
		to={Math.min(last, range.to + 9)}
		bind:show={() => show, setShow}
	/>
{/key}

<style>
	h1 {
		font-size: clamp(2.25rem, 7vw, 3rem);
		margin-bottom: 0.25rem;
	}
	.lede {
		margin: 0 0 1rem;
	}
	.settings {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
		margin-bottom: 1rem;
		font-weight: 600;
	}
	select {
		padding: 0.35rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
	}
</style>
