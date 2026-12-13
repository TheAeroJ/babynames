<!-- Guess the Decade: five rounds of five names. The rules are in lib/games.ts. -->
<script lang="ts">
	import Confetti from './Confetti.svelte';
	import LineChart from './LineChart.svelte';
	import ShareGame from './ShareGame.svelte';
	import { loadName } from '#lib/data.ts';
	import { formatPerMillion } from '#lib/format.ts';
	import {
		bestScore,
		decadeList,
		decadeOf,
		decadePoints,
		MAX_DECADE_SCORE,
		newSeed,
		recordScore,
		type DecadeRound
	} from '#lib/games.ts';
	import { metricValues } from '#lib/names.ts';
	import { SEX_LABEL, type Meta } from '#lib/types.ts';
	import { snapshot } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { tick } from 'svelte';

	let { rounds, meta }: { rounds: DecadeRound[]; meta: Meta } = $props();

	// The whole game is these two values. Everything else follows from them.
	let guesses: number[] = $state([]);
	/** Whether the answer to the latest guess is showing. */
	let revealed = $state(false);
	let newBest = $state(false);

	let index = $derived(guesses.length - (revealed ? 1 : 0));
	let finished = $derived(index === rounds.length);
	let round = $derived(rounds[Math.min(index, rounds.length - 1)]);
	let guess = $derived(revealed ? guesses[index] : null);
	let points = $derived(guesses.map((g, i) => decadePoints(g, rounds[i].year)));
	let score = $derived(points.reduce((a, b) => a + b, 0));
	let decades = $derived(decadeList(meta.years));

	// Looking at a name's page and coming back shouldn't lose the game.
	snapshot({
		id: 'decade-game',
		capture: () => ({ guesses: [...guesses], revealed }),
		restore: (saved) => ({ guesses, revealed } = saved)
	});

	// Move the focus to what's new, so keyboard and screen reader users don't get left behind.
	let heading: HTMLElement | undefined = $state();
	async function focusHeading() {
		await tick();
		heading?.focus();
	}

	function choose(decade: number) {
		guesses.push(decade);
		revealed = true;
		focusHeading();
	}
	function next() {
		revealed = false;
		if (guesses.length === rounds.length) newBest = recordScore('decade', score);
		focusHeading();
	}

	function verdict(guessed: number, year: number): string {
		const off = Math.abs(guessed - decadeOf(year)) / 10;
		if (off === 0) return 'Spot on!';
		if (off === 1) return 'So close.';
		return `${off} decades off.`;
	}

	/** The five names' histories, for the chart shown with the answer. */
	async function loadLines({ clues }: DecadeRound) {
		const found = await Promise.all(clues.map((clue) => loadName(fetch, clue.name)));
		return clues.flatMap(({ name, sex }, i) => {
			const series = found[i]?.[sex];
			if (!series) return [];
			return [
				{
					key: name,
					label: name,
					color: `var(--series-${i + 1})`,
					values: metricValues(series, sex, meta, 'perMillion')
				}
			];
		});
	}
</script>

{#if finished}
	{#if newBest}<Confetti />{/if}
	<section class="card">
		<h2 bind:this={heading} tabindex="-1">You scored {score} of {MAX_DECADE_SCORE}</h2>
		<p>
			{newBest ? "That's your new best!" : `Your best is ${Math.max(score, bestScore('decade'))}.`}
		</p>
		<ol class="summary">
			{#each rounds as r, i (r.year)}
				<li>
					<a href={resolve('/year/[year]', { year: String(r.year) })}>{r.year}</a>: you said {guesses[
						i
					]}s
					<strong class="num">+{points[i]}</strong>
				</li>
			{/each}
		</ol>
		<div class="actions">
			<a class="button primary" href="{resolve('/play/decade')}?game={newSeed()}">Play again</a>
			<ShareGame
				text="I scored {score} of {MAX_DECADE_SCORE} in Guess the Decade. Can you beat it with the same names?"
			/>
			<a class="button" href={resolve('/play')}>Other games</a>
		</div>
	</section>
{:else}
	<p class="progress muted">
		Round {index + 1} of {rounds.length} · <span class="num">{score}</span> points
	</p>

	{#if !revealed}
		<h2 bind:this={heading} tabindex="-1">
			These were popular in the same year. Which decade was it?
		</h2>
	{:else}
		<h2 bind:this={heading} tabindex="-1">
			It was {round.year}. {verdict(guess!, round.year)} <span class="num">+{points[index]}</span>
		</h2>
	{/if}

	<ul class="clues">
		{#each round.clues as { name, sex } (name)}
			<li class="card">
				{#if revealed}
					<a href={resolve('/name/[name]', { name })}>{name}</a>
				{:else}
					<strong>{name}</strong>
				{/if}
				<span class="muted">{SEX_LABEL[sex]}</span>
			</li>
		{/each}
	</ul>

	<div class="decades" role="group" aria-label="Decades">
		{#each decades as decade (decade)}
			{@const right = revealed && decade === decadeOf(round.year)}
			{@const wrong = guess === decade && !right}
			<button
				type="button"
				class:right
				class:wrong
				disabled={revealed}
				onclick={() => choose(decade)}
			>
				{decade}s{#if right}✓{:else if wrong}✗{/if}
			</button>
		{/each}
	</div>

	{#if revealed}
		<div class="actions">
			<button type="button" class="button primary" onclick={next}>
				{guesses.length === rounds.length ? 'See your score' : 'Next round'}
			</button>
			<a class="button" href={resolve('/year/[year]', { year: String(round.year) })}>
				More names from {round.year}
			</a>
		</div>
		<section class="card chart" aria-label="The five names over time">
			{#await loadLines(round)}
				<p class="muted">Loading the chart…</p>
			{:then lines}
				<p class="muted">
					Babies per million births of the same sex. The dashed line is {round.year}.
				</p>
				<LineChart
					series={lines}
					x0={meta.years[0]}
					marked={round.year}
					format={formatPerMillion}
					valueLabel="Per million births"
				/>
			{:catch}
				<p class="muted">The chart didn't load, but the game goes on.</p>
			{/await}
		</section>
	{/if}
{/if}

<style>
	.progress {
		margin: 0 0 0.5rem;
	}
	h2 {
		font-size: 1.5rem;
	}
	h2:focus {
		outline: none;
	}
	.clues {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 0.6rem;
		list-style: none;
		padding: 0;
		margin: 0 0 1.25rem;
	}
	.clues li {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		padding: 0.6rem 0.9rem;
	}
	.clues strong,
	.clues a {
		font-family: var(--font-display);
		font-size: 1.4rem;
		font-weight: 600;
		color: var(--ink);
	}
	.clues span {
		font-size: 0.85rem;
	}
	.decades {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 0.5rem;
	}
	.decades button {
		min-height: 44px;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	.decades button:hover:enabled {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.decades button:disabled {
		color: var(--ink-2);
		cursor: default;
	}
	.decades .right,
	.decades .wrong {
		/* Leaves room for the mark on a 360px phone. */
		font-size: 0.875rem;
	}
	.decades .right:disabled {
		border: 2px solid var(--up);
		color: var(--up);
	}
	.decades .wrong:disabled {
		border: 2px solid var(--down);
		color: var(--down);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 1.25rem;
	}
	.chart {
		margin-top: 1.25rem;
	}
	.chart p {
		margin-top: 0;
	}
	.summary {
		padding-left: 1.4rem;
		line-height: 1.9;
	}
</style>
