<!-- One sex's ranked list for a year, with movement since the previous year. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatCount } from '#lib/format.ts';
	import { SEX_LABEL, type Sex, type TopRow } from '#lib/types.ts';

	let { rows, sex, hasPrevious }: { rows: TopRow[]; sex: Sex; hasPrevious: boolean } = $props();

	let showAll = $state(false);
	let visible = $derived(showAll ? rows : rows.slice(0, 25));

	function movement(rank: number, prev: number | null) {
		if (!hasPrevious) return null;
		if (prev === null) return { text: 'new', label: 'not listed the year before', cls: 'new' };
		if (prev === rank) return { text: '–', label: 'same rank as the year before', cls: 'same' };
		const diff = prev - rank;
		return diff > 0
			? { text: `▲${diff}`, label: `up ${diff} from #${prev}`, cls: 'up' }
			: { text: `▼${-diff}`, label: `down ${-diff} from #${prev}`, cls: 'down' };
	}
</script>

<section class="card">
	<h2><span class="key" style:color="var(--sex-{sex})"></span>{SEX_LABEL[sex]}</h2>
	<ol>
		{#each visible as [name, count, prev], i (name)}
			{@const move = movement(i + 1, prev)}
			<li>
				<span class="rank num muted">{i + 1}</span>
				<a class="name" href={resolve('/name/[name]', { name })}>{name}</a>
				<span class="count num muted">{formatCount(count)}</span>
				{#if move}
					<span class="move num {move.cls}" title={move.label}>
						<span aria-hidden="true">{move.text}</span><span class="visually-hidden">{move.label}</span>
					</span>
				{/if}
			</li>
		{/each}
	</ol>
	{#if rows.length > 25}
		<button type="button" onclick={() => (showAll = !showAll)} aria-expanded={showAll}>
			{showAll ? 'Show top 25' : `Show all ${rows.length}`}
		</button>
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
	li {
		display: grid;
		grid-template-columns: 2.5rem 1fr auto 3.5rem;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.3rem 0;
		border-bottom: 1px solid var(--line);
	}
	.rank {
		text-align: right;
	}
	.name {
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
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
	button {
		margin-top: 0.75rem;
		background: none;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.35rem 1rem;
		cursor: pointer;
	}
	button:hover {
		border-color: var(--accent);
	}
</style>
