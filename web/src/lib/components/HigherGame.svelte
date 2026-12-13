<!-- Higher or Lower: pick the more common of two names until one is wrong. The rules are in
     lib/games.ts. -->
<script lang="ts">
	import Confetti from './Confetti.svelte';
	import ShareGame from './ShareGame.svelte';
	import { loadYear } from '#lib/data.ts';
	import { formatCount, formatRank } from '#lib/format.ts';
	import {
		bestScore,
		dealHigher,
		higherTopic,
		newSeed,
		recordScore,
		type HigherOption,
		type HigherQuestion
	} from '#lib/games.ts';
	import { snapshot } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { tick } from 'svelte';

	let { seed, years }: { seed: number; years: [number, number] } = $props();

	/** The question being asked, from 0. Every earlier one was right, so it's also the score. */
	let n = $state(0);
	/** The name picked, once there's an answer. */
	let picked: string | null = $state(null);
	let correct = $state(false);
	let newBest = $state(false);
	let attempt = $state(0);

	let streak = $derived(n + (picked && correct ? 1 : 0));
	let over = $derived(picked !== null && !correct);

	snapshot({
		id: 'higher-game',
		capture: () => ({ n, picked, correct }),
		restore: (saved) => ({ n, picked, correct } = saved)
	});

	// `attempt` isn't used here, but passing it in below makes "Try again" load the question again.
	async function loadQuestion(n: number, _attempt = 0): Promise<HigherQuestion> {
		const topic = higherTopic(seed, n, years);
		const summary = await loadYear(fetch, topic.year);
		return dealHigher(seed, n, topic, summary.top[topic.sex]);
	}
	let question = $derived(loadQuestion(n, attempt));

	let next: HTMLElement | undefined = $state();
	let prompt: HTMLElement | undefined = $state();

	async function pick(option: HigherOption, { options }: HigherQuestion) {
		picked = option.name;
		correct = options.every((o) => o.count <= option.count);
		if (correct)
			loadQuestion(n + 1).catch(() => {}); // fetch the next one early
		else newBest = recordScore('higher', n);
		// Focus the button, so pressing Enter or Space carries straight on.
		await tick();
		next?.focus();
	}
	async function advance() {
		n += 1;
		picked = null;
		await question.catch(() => {});
		await tick();
		prompt?.focus();
	}
</script>

{#if newBest}<Confetti />{/if}

<p class="muted">In a row: <strong class="num">{streak}</strong></p>

{#await question}
	<p class="muted wait">Loading names…</p>
{:then q}
	<h2 bind:this={prompt} tabindex="-1">
		Which name was given to more {q.sex === 'F' ? 'girls' : 'boys'} in {q.year}?
	</h2>
	<div class="options">
		{#each q.options as option (option.name)}
			{@const higher = q.options.every((o) => o.count <= option.count)}
			<button
				type="button"
				class="card"
				class:higher={picked && higher}
				class:wrong={picked === option.name && !higher}
				disabled={picked !== null}
				onclick={() => pick(option, q)}
			>
				<strong>{option.name}</strong>
				{#if picked}
					<span class="num">{formatCount(option.count)} babies, {formatRank(option.rank)}</span>
				{/if}
			</button>
		{/each}
	</div>

	<!-- Always present, so screen readers notice when the text inside it changes. -->
	<p class="result" role="status">
		{#if picked && correct}Right!{/if}
		{#if over}
			Not this time. You got {n} in a row{newBest ? ', your new best!' : '.'}
			{#if bestScore('higher') > n}Your best is {bestScore('higher')}.{/if}
		{/if}
	</p>

	{#if picked}
		<div class="actions">
			{#if correct}
				<button type="button" class="button primary" bind:this={next} onclick={advance}>
					Next
				</button>
			{:else}
				<a
					class="button primary"
					bind:this={next}
					href="{resolve('/play/higher')}?game={newSeed()}"
				>
					Play again
				</a>
				<ShareGame
					text="I got {n} in a row in Higher or Lower. Can you beat it with the same names?"
				/>
				<a class="button" href={resolve('/play')}>Other games</a>
			{/if}
		</div>
		<p>
			See
			{#each q.options as { name }, i (name)}
				{i ? ' or ' : ''}<a href={resolve('/name/[name]', { name })}>{name}</a>
			{/each}
			over time, or
			<a href={resolve('/year/[year]', { year: String(q.year) })}>more names from {q.year}</a>.
		</p>
	{/if}
{:catch}
	<p class="wait">The next names didn't load.</p>
	<button type="button" class="button" onclick={() => (attempt += 1)}>Try again</button>
{/await}

<style>
	h2 {
		font-size: 1.5rem;
	}
	h2:focus {
		outline: none;
	}
	.wait {
		min-height: 11rem;
	}
	.options {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.options button {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-height: 9rem;
		padding: 1rem 0.5rem;
		color: var(--ink);
		cursor: pointer;
		/* Keeps both cards the same size, and long names from pushing one wider. */
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.options button:hover:enabled {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.options button:disabled {
		cursor: default;
	}
	.options strong {
		font-family: var(--font-display);
		font-size: clamp(1.5rem, 6vw, 2.5rem);
		font-weight: 600;
		line-height: 1.1;
	}
	.options .higher {
		border: 2px solid var(--up);
	}
	.options .wrong {
		border: 2px solid var(--down);
	}
	.result {
		min-height: 1.5em;
		font-size: 1.15rem;
		font-weight: 600;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
</style>
