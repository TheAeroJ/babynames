<script lang="ts">
	import { formatCount } from '#lib/format.ts';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Group the years by decade, newest first: [[2020, [2020, 2021, ...]], ...]
	let decades = $derived.by(() => {
		const [first, last] = data.meta.years;
		const groups = new Map<number, number[]>();
		for (let y = last; y >= first; y--) {
			const decade = Math.floor(y / 10) * 10;
			if (!groups.has(decade)) groups.set(decade, []);
			groups.get(decade)!.unshift(y);
		}
		return [...groups];
	});

	const births = (y: number) => {
		const i = y - data.meta.years[0];
		return data.meta.totals.F[i] + data.meta.totals.M[i];
	};
</script>

<svelte:head>
	<title>Years · Baby Names Explorer</title>
</svelte:head>

<h1>Pick a year</h1>
<p class="muted">The top names, biggest movers, and brand-new names for every year since {data.meta.years[0]}.</p>
<p><a href={resolve('/race')}>Or watch the top 10 race through all of them →</a></p>

<div class="decades">
	{#each decades as [decade, years] (decade)}
		<section>
			<h2>{decade}s</h2>
			<ul>
				{#each years as y (y)}
					<li>
						<a href={resolve('/year/[year]', { year: String(y) })} title="{formatCount(births(y))} babies on record">{y}</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	h1 {
		font-size: 2.5rem;
	}
	.decades {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 1.25rem 2rem;
		margin-top: 1.5rem;
	}
	h2 {
		font-size: 1.1rem;
		margin-bottom: 0.4rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 0.3rem;
		list-style: none;
		padding: 0;
		margin: 0;
	}
	a {
		display: block;
		text-align: center;
		padding: 0.3rem 0;
		border-radius: 6px;
		background: var(--surface);
		border: 1px solid var(--line);
		text-decoration: none;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
	a:hover {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
</style>
