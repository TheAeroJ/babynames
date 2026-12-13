<script lang="ts">
	import YearList from '#lib/components/YearList.svelte';
	import { formatChange, formatCount, formatPerMillion } from '#lib/format.ts';
	import { FULL_RECORDS_FROM } from '#lib/names.ts';
	import { SEX_LABEL, SEXES, type DebutRow, type MoverRow, type Sex } from '#lib/types.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let summary = $derived(data.summary);
	let year = $derived(summary.year);
	let [first, last] = $derived(data.meta.years);
	let hasPrevious = $derived(year > first);
	let allYears = $derived(Array.from({ length: last - first + 1 }, (_, i) => last - i));
	// Every year's totals are in meta.json, so shares of births can be worked out here.
	function perMillion(count: number, sex: Sex, inYear: number) {
		return (count / data.meta.totals[sex][inYear - first]) * 1_000_000;
	}
	const yearHref = (y: number) => resolve('/year/[year]', { year: String(y) });
</script>

<svelte:head>
	<title>Baby names of {year} · Baby Names Explorer</title>
	<meta name="description" content="The most popular baby names in the United States in {year}." />
</svelte:head>

<!-- SVELTE: snippets are reusable chunks of markup defined inside a component. These two are
     used once per sex below, with different data each time. -->
{#snippet movers(title: string, sex: Sex, rows: MoverRow[] | null)}
	{#if rows?.length}
		<h3>{title}</h3>
		<ul class="mini">
			{#each rows as [name, count, prevCount] (name)}
				{@const now = perMillion(count, sex, year)}
				{@const before = perMillion(prevCount, sex, year - 1)}
				<li>
					<a href={resolve('/name/[name]', { name })}>{name}</a>
					<span class="muted num">
						{formatPerMillion(before)} → {formatPerMillion(now)}
						<strong class="change">{formatChange(now, before)}</strong>
					</span>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

{#snippet debuts(rows: DebutRow[] | null)}
	{#if rows?.length}
		<h3>New this year</h3>
		<ul class="mini">
			{#each rows as [name, count] (name)}
				<li>
					<a href={resolve('/name/[name]', { name })}>{name}</a>
					<span class="muted num">{formatCount(count)} babies</span>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<header class="top">
	<nav class="years" aria-label="Other years">
		{#if year > first}<a href={yearHref(year - 1)} rel="prev">← {year - 1}</a>{/if}
		<label>
			<span class="visually-hidden">Jump to year</span>
			<select value={year} onchange={(e) => goto(yearHref(Number(e.currentTarget.value)))}>
				{#each allYears as y (y)}<option value={y}>{y}</option>{/each}
			</select>
		</label>
		{#if year < last}<a href={yearHref(year + 1)} rel="next">{year + 1} →</a>{/if}
	</nav>
	<h1>Baby names of {year}</h1>
	<p class="lede">
		<strong class="num">{formatCount(summary.total.F + summary.total.M)}</strong> babies on record,
		sharing <strong class="num">{formatCount(summary.distinct.F + summary.distinct.M)}</strong> different
		names ({formatCount(summary.distinct.F)} female, {formatCount(summary.distinct.M)} male).
	</p>
	{#if year < FULL_RECORDS_FROM}
		<p class="muted">
			Records from before {FULL_RECORDS_FROM} are incomplete: many people born then never got a Social
			Security number, especially men. <a href={resolve('/about')}>About the data</a>
		</p>
	{/if}
</header>

<div class="columns">
	{#each SEXES as sex (sex)}
		<YearList {year} {sex} top={summary.top[sex]} total={summary.distinct[sex]} {hasPrevious} />
	{/each}
</div>

{#if hasPrevious}
	<h2 class="section">On the move</h2>
	<p class="muted">
		Names whose popularity changed most since {year - 1}, in babies per million births, and names
		given for the very first time. The order favors changes too big to be chance, so a few extra
		babies with a rare name don't count for much. <a href={resolve('/about')}>How it's calculated</a>
	</p>
	<div class="columns">
		{#each SEXES as sex (sex)}
			<section class="card">
				<h2 class="small"><span class="key" style:color="var(--sex-{sex})"></span>{SEX_LABEL[sex]}</h2>
				{@render movers('Biggest risers', sex, summary.climbers[sex])}
				{@render movers('Biggest fallers', sex, summary.fallers[sex])}
				{@render debuts(summary.debuts[sex])}
			</section>
		{/each}
	</div>
{/if}

<style>
	.years {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 0.75rem;
	}
	.years a {
		text-decoration: none;
		font-weight: 600;
	}
	select {
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--line);
		border-radius: 6px;
		background: var(--surface);
	}
	h1 {
		font-size: clamp(2.25rem, 7vw, 3.5rem);
	}
	.lede {
		font-size: 1.1rem;
		max-width: 62ch;
	}
	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: 1rem;
		align-items: start;
	}
	.section {
		margin-top: 2.5rem;
	}
	h2.small {
		font-size: 1.35rem;
	}
	h3 {
		font-family: var(--font-body);
		font-size: 0.85rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-2);
		margin: 1.25rem 0 0.4rem;
	}
	.mini {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	.mini li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.2rem 0;
		border-bottom: 1px solid var(--line);
	}
	.mini a {
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
	}
	.mini span {
		font-size: 0.85rem;
	}
	.change {
		display: inline-block;
		min-width: 3.2rem;
		text-align: right;
		color: var(--ink);
	}
</style>
