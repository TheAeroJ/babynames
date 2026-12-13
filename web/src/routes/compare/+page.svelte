<script lang="ts">
	import NameChart from '#lib/components/NameChart.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import { loadName } from '#lib/data.ts';
	import { formatCount, formatRank } from '#lib/format.ts';
	import { dominantSex, sexStats } from '#lib/names.ts';
	import { SEX_LABEL, type Sex } from '#lib/types.ts';
	import { formatCompare, freeSlot, MAX_COMPARE, metricFrom, sameLine, updateQuery, type CompareEntry } from '#lib/url.ts';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let metric = $derived(metricFrom(page.url));
	let latestYear = $derived(data.meta.years[1]);
	let lines = $derived(
		data.lines.map((l) => ({
			...l,
			key: formatCompare([l.entry]),
			// Short, to fit at the end of a line on a phone. A note under the chart explains the "+".
			label: `${l.entry.name}${l.entry.all ? '+' : ''} (${l.entry.sex})`,
			color: `var(--series-${l.entry.slot + 1})`,
			sex: l.entry.sex,
			stats: sexStats(l.series, data.meta)
		}))
	);
	let missing = $derived(
		data.entries.filter((e) => !data.lines.some((l) => l.entry === e))
	);
	let full = $derived(data.entries.length >= MAX_COMPARE);
	let message = $state('');

	function setEntries(entries: CompareEntry[]) {
		return updateQuery(page.url, { n: entries.length ? formatCompare(entries) : null });
	}

	async function add(name: string) {
		message = '';
		const found = await loadName(fetch, name);
		if (!found) {
			message = `No babies named ${name} on record.`;
			return;
		}
		// Prefer the sex the name is most often given to, unless that one's already on the chart.
		const has = (sex: Sex) => 
			data.entries.some((e) => sameLine(e, { name, sex, slot: 0 }));
		const preferred = dominantSex(found);
		const other: Sex = preferred === 'F' ? 'M' : 'F';
		const sex = !has(preferred) ? preferred : found[other] && !has(other) ? other : null;
		if (!sex) {
			message = `${name} is already on the chart.`;
			return;
		}
		const slot = freeSlot(new Set(data.entries.map((e) => e.slot)));
		await setEntries([...data.entries, { name, sex, slot }]);
	}

	function remove(entry: CompareEntry) {
		message = '';
		setEntries(data.entries.filter((e) => e !== entry));
	}

	/** Switch a line between one spelling and its whole family. */
	function toggleAll({ entry, leader }: (typeof lines)[number]) {
		const next = { ...entry, all: !entry.all };
		// Aidan and Aiden share a family, so with all spellings they'd be the same line twice.
		const taken = lines.some(
			(l) =>
				l.entry !== entry &&
				(sameLine(l.entry, next) || (next.all && l.entry.all && l.leader === leader && l.sex === entry.sex))
		);
		message = taken ? `${next.all ? `All spellings of ${entry.name}` : entry.name} already on the chart.` : '';
		if (!taken) setEntries(data.entries.map((e) => (e === entry ? next : e)));
	}

	const examples = [
		{ label: 'Jennifer, Jessica and Ashley', n: 'Jennifer-F-0,Jessica-F-1,Ashley-F-2' },
		{ label: 'Leslie: female vs male', n: 'Leslie-F-1,Leslie-M-0' },
		{ label: 'Aiden: one spelling vs all of them', n: 'Aiden-M-0,Aiden-M-1-all' },
		{ label: 'Mary vs Olivia', n: 'Mary-F-0,Olivia-F-1' },
		{ label: 'John, Michael and Liam', n: 'John-M-0,Michael-M-1,Liam-M-2' }
	];
</script>

<svelte:head>
	<title>Compare names · Baby Names Explorer</title>
</svelte:head>

<h1>Compare names</h1>
<p class="muted intro">Put up to {MAX_COMPARE} names on one chart to see how their popularity rose and fell.</p>

<div class="picker">
	<ul class="chips" aria-label="Names on the chart">
		{#each lines as l (l.key)}
			<li class="chip">
				<span class="key" style:color={l.color}></span>
				<a href={resolve('/name/[name]', { name: l.entry.name })}>{l.entry.name}</a>
				<span class="muted">{SEX_LABEL[l.sex]}</span>
				{#if l.leader}
					<!-- aria-pressed makes this a toggle button: screen readers say whether it's on. -->
					<button
						type="button"
						class="all"
						aria-pressed={l.entry.all}
						aria-label="All spellings of {l.entry.name} ({l.sex})"
						onclick={() => toggleAll(l)}>All spellings</button
					>
				{/if}
				<button type="button" aria-label="Remove {l.label}" onclick={() => remove(l.entry)}>×</button>
			</li>
		{/each}
	</ul>
	{#if !full}
		<div class="add"><SearchBox label="Add a name" placeholder="Add a name" compact onselect={add} /></div>
	{/if}
</div>
<!-- SVELTE: role="status" makes screen readers announce the message when it changes. -->
<p class="message" role="status">
	{message}
	{#if missing.length}
		Not on record: {missing.map((e) => `${e.name} (${e.sex})`).join(', ')}.
	{/if}
</p>

{#if lines.length}
	<section class="card">
		<NameChart
			{lines}
			meta={data.meta}
			bind:metric={() => metric, (m) => updateQuery(page.url, { m: m === 'perMillion' ? null : m })}
		/>
		{#if lines.some((l) => l.entry.all)}
			<p class="muted note">
				<strong>+</strong> means all of a name's spellings, counted as one name. Its rank is where that
				total would place among single spellings. <a href={resolve('/about')}>How spellings are grouped</a>
			</p>
		{/if}
	</section>

	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th scope="col">Name</th>
					<th scope="col" class="r">Babies</th>
					<th scope="col" class="r">Peak year</th>
					<th scope="col" class="r">Best rank</th>
					<th scope="col" class="r">Rank in {latestYear}</th>
				</tr>
			</thead>
			<tbody>
				{#each lines as l (l.key)}
					<tr>
						<th scope="row"><span class="key" style:color={l.color}></span>{l.label}
							{#if l.spellings}<span class="muted">{l.spellings} spellings</span>{/if}</th>
						<td class="r num">{formatCount(l.stats.total)}</td>
						<td class="r num">{l.stats.peak.year}</td>
						<td class="r num">{formatRank(l.stats.bestRank.rank)}</td>
						<td class="r num">{l.stats.latestRank ? formatRank(l.stats.latestRank) : '—'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{:else}
	<section class="examples">
		<h2>Try one of these</h2>
		<ul>
			{#each examples as ex (ex.n)}
				<li><a href="{resolve('/compare')}?n={ex.n}">{ex.label}</a></li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	h1 {
		font-size: 2.5rem;
	}
	.intro {
		margin-top: -0.25rem;
	}
	.picker {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.chips {
		display: contents;
		list-style: none;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.3rem 0.4rem 0.3rem 0.8rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 999px;
	}
	.chip a {
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
	}
	.chip .muted {
		font-size: 0.85rem;
	}
	.chip button {
		border: 0;
		background: none;
		cursor: pointer;
		font-size: 1.2rem;
		line-height: 1;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		color: var(--ink-2);
	}
	.chip button:hover {
		background: var(--accent-soft);
		color: var(--ink);
	}
	.chip .all {
		width: auto;
		padding: 0 0.6rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		font-size: 0.8rem;
	}
	.chip .all[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--surface);
		font-weight: 600;
	}
	.note {
		margin: 0.75rem 0 0;
		font-size: 0.875rem;
	}
	tbody th .muted {
		display: inline-block;
		margin-left: 0.35rem;
		font-size: 0.85rem;
		font-weight: 400;
	}
	.add {
		width: 220px;
	}
	.message {
		margin: 0.5rem 0;
		color: var(--ink-2);
	}
	.message:empty {
		margin: 0;
	}
	.table-wrap {
		overflow-x: auto;
		margin-top: 1.5rem;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		min-width: 520px;
	}
	th,
	td {
		padding: 0.45rem 0.75rem;
		border-bottom: 1px solid var(--line);
		text-align: left;
	}
	.r {
		text-align: right;
	}
	tbody th {
		font-weight: 600;
	}
	.examples ul {
		padding-left: 1.2rem;
		line-height: 2;
	}
</style>
