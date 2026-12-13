<script lang="ts">
	import LetterStory from '#lib/components/LetterStory.svelte';
	import LineChart from '#lib/components/LineChart.svelte';
	import StoryNames from '#lib/components/StoryNames.svelte';
	import { formatCount, formatTenths } from '#lib/format.ts';
	import { FULL_RECORDS_FROM } from '#lib/names.ts';
	import { aroundYear } from '#lib/trends.ts';
	import { SEX_LABEL, SEXES } from '#lib/types.ts';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let stories = $derived(data.stories);
	let [first, last] = $derived(stories.years);
	const at = (values: number[], year: number) => values[year - first];

	let topTen = $derived(
		SEXES.map((sex) => ({
			key: sex,
			label: SEX_LABEL[sex],
			color: `var(--sex-${sex})`,
			values: stories.variety.top10[sex]
		}))
	);
	let length = $derived(stories.letters.length);
	let longest = $derived(first + length.F.indexOf(Math.max(...length.F)));

	const contents = [
		['variety', 'More and more names'],
		['letters', 'Letters'],
		['fads', 'Fads'],
		['comebacks', 'Comebacks'],
		['switched', 'Switched sides'],
		['unisex', 'For anyone'],
		['gone', 'Gone']
	];
</script>

<svelte:head>
	<title>Discover · Baby Names Explorer</title>
	<meta
		name="description"
		content="Stories in {last -
			first +
			1} years of U.S. baby names: fads, comebacks, names that switched sides, and names nobody uses anymore."
	/>
</svelte:head>

<h1>Discover</h1>
<p class="lede">
	What {last - first + 1} years of baby names have to say, when you look at all of them at once.
</p>

<nav aria-label="Stories">
	<ul class="pills">
		{#each contents as [id, label] (id)}<li><a href="#{id}">{label}</a></li>{/each}
	</ul>
</nav>

<section id="variety" aria-labelledby="variety-heading">
	<h2 id="variety-heading">Parents used to agree. Now they don't.</h2>
	<p>
		In 1950, the ten most popular boys' names covered <strong>
			{formatTenths(at(stories.variety.top10.M, 1950))}
		</strong>
		of all baby boys. In {last} they covered just
		<strong>{formatTenths(at(stories.variety.top10.M, last))}</strong>. Back then, {at(
			stories.variety.half.M,
			1950
		)} names were enough for half the boys and
		{at(stories.variety.half.F, 1950)} for half the girls. Now it takes {formatCount(
			at(stories.variety.half.M, last)
		)}
		and {formatCount(at(stories.variety.half.F, last))}.
	</p>
	<div class="card">
		<h3>Babies given a top 10 name</h3>
		<LineChart
			series={topTen}
			x0={first}
			format={formatTenths}
			valueLabel="Share of babies given a top 10 name"
			shade={{ before: FULL_RECORDS_FROM, label: 'Partial records' }}
		/>
	</div>
	<p>
		<a href={resolve('/year/[year]', { year: '1950' })}>The names of 1950 →</a>
		<a href={resolve('/year/[year]', { year: String(last) })}>The names of {last} →</a>
		<a href={resolve('/race')}>Watch the top 10 race →</a>
	</p>
</section>

<section id="letters" aria-labelledby="letters-heading">
	<h2 id="letters-heading">Every generation has its letters</h2>
	<p>
		Around 2011, more than a third of boys had a name ending in N: Mason, Ethan, Jayden, Aiden. Pick
		a letter to see when it was in style, and which names were behind it.
	</p>
	<LetterStory letters={stories.letters} years={stories.years} />
	<p>
		Names got longer, too. The average girl's name had {at(length.F, first).toFixed(1)} letters in {first}
		and {at(length.F, longest).toFixed(1)} in {longest}, and is back down to {at(
			length.F,
			last
		).toFixed(1)}
		today.
	</p>
</section>

<!-- The small charts share one key, so it's explained once here. -->
<p class="key-note muted">
	The small charts below run from {first} to {last}, as a share of births, each scaled to the name's
	own peak.
	{#each SEXES as sex (sex)}<span class="key" style:color="var(--sex-{sex})"></span>{SEX_LABEL[
			sex
		]}&ensp;{/each}
</p>

<section id="fads" aria-labelledby="fads-heading">
	<h2 id="fads-heading">Here today, gone tomorrow</h2>
	<p>
		The sharpest spikes in the data: names that shot up and vanished within a few years. The records
		don't say why, but the dates are often a good clue.
	</p>
	<StoryNames rows={stories.fads}>
		<!-- SVELTE: a snippet written inside a component's tags is passed to it as a prop of the
		     same name. StoryNames calls this one for each row. -->
		{#snippet caption(row)}Peaked in {row.year}{/snippet}
	</StoryNames>
</section>

<section id="comebacks" aria-labelledby="comebacks-heading">
	<h2 id="comebacks-heading">Grandma's name is cool again</h2>
	<p>Popular long ago, nearly forgotten in between, and now popular all over again.</p>
	<StoryNames rows={stories.comebacks}>
		{#snippet caption(row)}Scarce by the {aroundYear(row.year)}{/snippet}
	</StoryNames>
</section>

<section id="switched" aria-labelledby="switched-heading">
	<h2 id="switched-heading">Names that switched sides</h2>
	<p>
		Some names go from mostly one sex to mostly the other. Of the {stories.flipped.toFemale +
			stories.flipped.toMale}
		we found, {stories.flipped.toFemale} went from boys to girls and {stories.flipped.toMale} from girls
		to boys. These are the ones widely used on both sides of the switch.
	</p>
	<StoryNames rows={stories.flipped.names}>
		{#snippet caption(row)}
			{row.now === 'F' ? 'Boys → girls' : 'Girls → boys'}, {aroundYear(row.year)}
		{/snippet}
	</StoryNames>
</section>

<section id="unisex" aria-labelledby="unisex-heading">
	<h2 id="unisex-heading">Names for anyone</h2>
	<p>The most evenly split names of {last}, among those given to at least 1,000 babies.</p>
	<StoryNames rows={stories.unisex}>
		{#snippet caption(row)}{formatCount(row.latest[0])} girls, {formatCount(row.latest[1])} boys{/snippet}
	</StoryNames>
</section>

<section id="gone" aria-labelledby="gone-heading">
	<h2 id="gone-heading">Names nobody uses anymore</h2>
	<p>
		All at their best by 1920. None has been given to 5 babies of the same sex in any of the last
		ten years, which is the fewest the records show.
	</p>
	<StoryNames rows={stories.gone}>
		{#snippet caption(row)}Last listed in {row.year}{/snippet}
	</StoryNames>
</section>

<p class="muted">
	These lists come from rules applied to every name, with one spelling per name. <a
		href="{resolve('/about')}#trends"
	>
		How it works
	</a>
</p>

<style>
	h1 {
		font-size: clamp(2.5rem, 8vw, 3.5rem);
		margin-bottom: 0.25rem;
	}
	.lede {
		font-size: 1.15rem;
		margin: 0 0 1.25rem;
	}
	section {
		margin-top: 3rem;
		scroll-margin-top: 1rem;
	}
	section > p {
		max-width: 68ch;
	}
	h2 {
		font-size: 1.9rem;
	}
	h3 {
		font-size: 1.1rem;
	}
	#variety a {
		margin-right: 1rem;
	}
	.key-note {
		margin: 3rem 0 -1.5rem;
		font-size: 0.875rem;
	}
</style>
