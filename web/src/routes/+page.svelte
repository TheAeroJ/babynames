<script lang="ts">
	import SearchBox from '#lib/components/SearchBox.svelte';
	import { formatCount } from '#lib/format.ts';
	import { SEX_LABEL, SEXES } from '#lib/types.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let [first, last] = $derived(data.meta.years);
	let distinct = $derived((i: number) => data.meta.distinct.F[i] + data.meta.distinct.M[i]);
	let years = $derived(Array.from({ length: last - first + 1 }, (_, i) => last - i));

	// SVELTE: an ordinary variable is fine for values the markup never needs to react to.
	let bornIn = $state(1990);

	const featured = ['Mary', 'Jennifer', 'Leslie', 'Liam', 'Ashley', 'Elvis', 'Nevaeh', 'Gertrude'];
</script>

<svelte:head>
	<title>Baby Names Explorer</title>
	<meta
		name="description"
		content="Explore {last - first + 1} years of U.S. baby names: look up any name, compare names, and see what was popular the year you were born."
	/>
</svelte:head>

<section class="hero">
	<h1>What's your name?</h1>
	<p class="lede muted">
		See how any name rose and fell across {last - first + 1} years of U.S. birth records.
	</p>
	<div class="search"><SearchBox label="Search for a name" placeholder="e.g. Olivia" /></div>
	<p class="featured">
		Or try
		{#each featured as name, i (name)}
			<a href={resolve('/name/[name]', { name })}>{name}</a>{i < featured.length - 1 ? ', ' : ''}
		{/each}
	</p>
</section>

<section class="born card">
	<!-- SVELTE: `onsubmit` with preventDefault keeps the browser from reloading the page. -->
	<form
		onsubmit={(e) => {
			e.preventDefault();
			goto(resolve('/year/[year]', { year: String(bornIn) }));
		}}
	>
		<label for="born">Born in</label>
		<select id="born" bind:value={bornIn}>
			{#each years as y (y)}<option value={y}>{y}</option>{/each}
		</select>
		<button type="submit">See that year's names</button>
	</form>
</section>

<section class="fact">
	<p>
		In {first}, all the babies on record shared just <strong class="num">{formatCount(distinct(0))}</strong> names.
		By {last} there were <strong class="num">{formatCount(distinct(last - first))}</strong>.
	</p>
	<p class="more"><a href={resolve('/discover')}>Discover more stories in the names →</a></p>
	<p class="more"><a href={resolve('/play')}>Or test yourself with a game →</a></p>
</section>

<section>
	<h2>Top names of {last}</h2>
	<div class="tops">
		{#each SEXES as sex (sex)}
			<div class="card">
				<h3><span class="key" style:color="var(--sex-{sex})"></span>{SEX_LABEL[sex]}</h3>
				<ol>
					{#each data.latest.top[sex].slice(0, 10) as [name, count] (name)}
						<li>
							<a href={resolve('/name/[name]', { name })}>{name}</a>
							<span class="muted num">{formatCount(count)}</span>
						</li>
					{/each}
				</ol>
			</div>
		{/each}
	</div>
	<p><a href={resolve('/year/[year]', { year: String(last) })}>All of {last}'s top 100 →</a></p>
</section>

<style>
	.hero {
		text-align: center;
		padding: 2.5rem 0 1.5rem;
	}
	.hero h1 {
		font-size: clamp(2.5rem, 8vw, 4.25rem);
	}
	.lede {
		font-size: 1.2rem;
		margin: 0 auto 1.75rem;
		max-width: 40ch;
	}
	.search {
		max-width: 520px;
		margin: 0 auto;
		text-align: left;
	}
	.search :global(label) {
		/* The big heading already says what the box is for. */
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.featured {
		margin-top: 1rem;
		color: var(--ink-2);
	}
	.born {
		max-width: 520px;
		margin: 1rem auto 0;
	}
	form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
	}
	label {
		font-weight: 600;
	}
	select,
	button {
		padding: 0.45rem 0.8rem;
		border-radius: 8px;
		border: 1px solid var(--line);
		background: var(--surface);
	}
	button {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--surface);
		font-weight: 600;
		cursor: pointer;
	}
	.fact {
		text-align: center;
		font-family: var(--font-display);
		font-size: 1.35rem;
		max-width: 34ch;
		margin: 2.5rem auto;
	}
	.more {
		font-family: var(--font-body);
		font-size: 1rem;
	}
	.fact strong {
		color: var(--accent);
	}
	h2 {
		font-size: 1.75rem;
	}
	h3 {
		font-size: 1.2rem;
	}
	.tops {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 1rem;
	}
	ol {
		margin: 0;
		padding-left: 1.6rem;
	}
	li {
		padding: 0.2rem 0;
	}
	li a {
		font-weight: 600;
		color: var(--ink);
		text-decoration: none;
		margin-right: 0.5rem;
	}
	li a:hover {
		text-decoration: underline;
	}
</style>
