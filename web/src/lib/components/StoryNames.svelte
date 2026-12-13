<!-- A grid of names for a Discover story: each links to its page, with a small chart and a
     caption. A last link puts the first few on one compare chart. -->
<!-- SVELTE: `generics` makes this a generic component. Whatever kind of row the page passes
     in, its `caption` snippet receives that same kind, with all its fields. -->
<script lang="ts" generics="Row extends StoryRow">
	import Sparkline from './Sparkline.svelte';
	import type { StoryRow } from '#lib/types.ts';
	import { formatCompare, MAX_COMPARE } from '#lib/url.ts';
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';

	let { rows, caption }: { rows: Row[]; caption: Snippet<[Row]> } = $props();

	// Compare each name for the sex that reached the higher peak.
	const mainSex = (row: StoryRow) =>
		Math.max(...(row.F ?? [0])) >= Math.max(...(row.M ?? [0])) ? 'F' : 'M';
	let compared = $derived(
		rows
			.slice(0, MAX_COMPARE)
			.map((row, slot) => ({ name: row.name, sex: mainSex(row), slot }) as const)
	);
</script>

<ul>
	{#each rows as row (row.name)}
		<li class="card">
			<a href={resolve('/name/[name]', { name: row.name })}>{row.name}</a>
			<Sparkline {row} />
			<span class="muted">{@render caption(row)}</span>
		</li>
	{/each}
</ul>
<p>
	<a href="{resolve('/compare')}?n={formatCompare(compared)}">
		See the first {compared.length} on one chart →
	</a>
</p>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(clamp(140px, 17vw, 190px), 1fr));
		gap: 0.75rem;
		list-style: none;
		padding: 0;
		margin: 1rem 0;
	}
	li {
		/* The link covers the whole card (see a::after), so a tap anywhere opens the name. */
		position: relative;
		padding: 0.75rem 0.9rem;
	}
	li:hover {
		border-color: var(--accent);
	}
	li a {
		font-family: var(--font-display);
		font-size: 1.2rem;
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
	}
	li a::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	li span {
		display: block;
		margin-top: 0.4rem;
		font-size: 0.85rem;
	}
</style>
