<!--
	One sex's ranked list for a year, with movement since the previous year. The top 100 come
	with the page; the full list is only downloaded if someone asks for it.
-->
<script lang="ts">
	import { snapshot } from '$app/navigation';
	import { resolve } from '$app/paths';
	import VirtualList from '#lib/components/VirtualList.svelte';
	import { loadYearNames } from '#lib/data.ts';
	import { formatCount } from '#lib/format.ts';
	import { SEX_LABEL, type Sex, type TopRow, type YearNameRow } from '#lib/types.ts';

	interface Props {
		year: number;
		sex: Sex;
		top: TopRow[];
		/** How many names the full list has. */
		total: number;
		hasPrevious: boolean;
	}
	let { year, sex, top, total, hasPrevious }: Props = $props();

	type View = 'top25' | 'top100' | 'all';
	interface Row {
		rank: number;
		name: string;
		count: number;
		/** null: not listed the year before. undefined: not known (only the top 1,000 have it). */
		prev?: number | null;
	}

	let view: View = $state('top25');
	let filter = $state('');
	let scrollTop = $state(0);
	let attempt = $state(0);

	const toRows = (rows: YearNameRow[]): Row[] =>
		rows.map(([name, count, prev], i) => ({ rank: i + 1, name, count, prev }));

	let topRows = $derived(toRows(view === 'top25' ? top.slice(0, 25) : top));

	// SVELTE: a `$derived` value can be a promise. It's replaced when `year` changes or the
	// "all" view is opened, and the `{#await}` block below shows whichever state it's in.
	let everyName = $derived.by(() => {
		void attempt; // "Try again" changes this, which makes the list load again
		return view === 'all' ? loadYearNames(fetch, year, sex).then(toRows) : null;
	});

	// SVELTEKIT: without this, opening a name and pressing Back would return to a collapsed
	// list. `capture` runs on leaving the page, `restore` on coming back through history.
	snapshot({
		// svelte-ignore state_referenced_locally
		id: `year-list-${sex}`,
		capture: () => ({ view, filter, scrollTop }),
		restore: (saved) => ({ view, filter, scrollTop } = saved)
	});

	function matching(rows: Row[]): Row[] {
		const text = filter.trim().toLowerCase();
		return text ? rows.filter((r) => r.name.toLowerCase().includes(text)) : rows;
	}

	function movement(rank: number, prev: number | null | undefined) {
		if (!hasPrevious || prev === undefined) return null;
		if (prev === null) return { text: 'new', label: 'not listed the year before', cls: 'new' };
		if (prev === rank) return { text: '–', label: 'same rank as the year before', cls: 'same' };
		const diff = prev - rank;
		return diff > 0
			? { text: `▲${diff}`, label: `up ${diff} from #${prev}`, cls: 'up' }
			: { text: `▼${-diff}`, label: `down ${-diff} from #${prev}`, cls: 'down' };
	}
</script>

{#snippet nameRow({ rank, name, count, prev }: Row)}
	{@const move = movement(rank, prev)}
	<div class="row" class:wide={view === 'all'}>
		<span class="rank num muted">{formatCount(rank)}</span>
		<a class="name" href={resolve('/name/[name]', { name })}>{name}</a>
		<span class="count num muted">{formatCount(count)}</span>
		{#if move}
			<span class="move num {move.cls}" title={move.label}>
				<span aria-hidden="true">{move.text}</span><span class="visually-hidden">{move.label}</span>
			</span>
		{/if}
	</div>
{/snippet}

{#snippet viewButton(value: View, text: string)}
	<button type="button" aria-pressed={view === value} onclick={() => (view = value)}>{text}</button>
{/snippet}

<section class="card">
	<h2><span class="key" style:color="var(--sex-{sex})"></span>{SEX_LABEL[sex]}</h2>
	<div class="views" role="group" aria-label="{SEX_LABEL[sex]} names to show">
		{@render viewButton('top25', 'Top 25')}
		{@render viewButton('top100', 'Top 100')}
		{@render viewButton('all', `All ${formatCount(total)}`)}
	</div>

	{#if everyName}
		<input
			type="search"
			aria-label="Filter {SEX_LABEL[sex].toLowerCase()} names"
			placeholder="Filter, e.g. “ann”"
			autocomplete="off"
			spellcheck="false"
			bind:value={filter}
			oninput={() => (scrollTop = 0)}
		/>
		{#await everyName}
			<p class="status loading muted">Loading {formatCount(total)} names…</p>
		{:then rows}
			{@const matches = matching(rows)}
			<p class="status muted" aria-live="polite">
				{#if matches.length === rows.length}
					{formatCount(rows.length)} names{hasPrevious ? '. Movement is shown for the top 1,000.' : ''}
				{:else}
					{formatCount(matches.length)} of {formatCount(rows.length)} names
				{/if}
			</p>
			<!-- SVELTE: `{#key}` rebuilds its contents when the value changes. Here, a new filter
			     starts the list from the top again. -->
			{#key filter}
				<VirtualList
					items={matches}
					rowHeight={36}
					label="All {SEX_LABEL[sex].toLowerCase()} names of {year}"
					row={nameRow}
					bind:scrollTop
				/>
			{/key}
		{:catch}
			<p class="status">
				The full list didn't load.
				<button type="button" onclick={() => attempt++}>Try again</button>
			</p>
		{/await}
	{:else}
		<ol>
			{#each topRows as row (row.name)}
				<li>{@render nameRow(row)}</li>
			{/each}
		</ol>
	{/if}
</section>

<style>
	h2 {
		font-size: 1.35rem;
	}
	ol {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	.row {
		display: grid;
		grid-template-columns: 2.5rem 1fr auto 3.5rem;
		align-items: baseline;
		gap: 0.5rem;
		box-sizing: border-box;
		height: 36px;
		line-height: 35px;
		border-bottom: 1px solid var(--line);
	}
	/* Room for ranks like 17,297. */
	.row.wide {
		grid-template-columns: 3.25rem 1fr auto 3rem;
		padding-right: 0.5rem;
	}
	.rank {
		text-align: right;
	}
	.name {
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.name:hover {
		text-decoration: underline;
	}
	.count {
		font-size: 0.9rem;
	}
	.move {
		font-size: 0.8rem;
		text-align: right;
	}
	.up {
		color: var(--up);
	}
	.down {
		color: var(--down);
	}
	.new {
		color: var(--accent);
		font-weight: 600;
	}
	.same {
		color: var(--ink-2);
	}
	.views {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-bottom: 0.75rem;
	}
	button {
		background: none;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.35rem 0.9rem;
		font-size: 0.9rem;
		cursor: pointer;
	}
	button:hover {
		border-color: var(--accent);
	}
	button[aria-pressed='true'] {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--surface);
		font-weight: 600;
	}
	input {
		width: 100%;
		padding: 0.4rem 0.7rem;
		font-size: 1rem;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.status {
		font-size: 0.85rem;
		margin: 0.5rem 0;
	}
	/* About as tall as the list that replaces it, so the page doesn't jump. */
	.loading {
		min-height: min(65vh, 900px);
	}
</style>
