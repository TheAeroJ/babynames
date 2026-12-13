<script lang="ts">
	import { bestScore, MAX_DECADE_SCORE } from '#lib/games.ts';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';

	let best = $state({ decade: 0, higher: 0 });
	// Best scores are kept in this browser, so they're unknown while the page is built.
	onMount(() => {
		best = { decade: bestScore('decade'), higher: bestScore('higher') };
	});
</script>

<svelte:head>
	<title>Play · Baby Names Explorer</title>
	<meta
		name="description"
		content="Two quick games with real U.S. baby names: guess the decade, and higher or lower."
	/>
</svelte:head>

<h1>Play</h1>
<p class="lede muted">Two quick games, dealt from real birth records.</p>

<div class="games">
	<section class="card" aria-labelledby="decade">
		<h2 id="decade"><a href={resolve('/play/decade')}>Guess the Decade</a></h2>
		<p>
			Five names that were popular in the same year. When was it? The closer your guess, the more
			you score.
		</p>
		<p class="muted">
			{best.decade ? `Your best: ${best.decade} of ${MAX_DECADE_SCORE}` : 'Five rounds'}
		</p>
	</section>
	<section class="card" aria-labelledby="higher">
		<h2 id="higher"><a href={resolve('/play/higher')}>Higher or Lower</a></h2>
		<p>Two names, one year. Which was given to more babies? Keep going until you get one wrong.</p>
		<p class="muted">
			{best.higher ? `Your best: ${best.higher} in a row` : 'It gets harder as you go'}
		</p>
	</section>
</div>

<style>
	h1 {
		font-size: clamp(2.5rem, 8vw, 3.5rem);
		margin-bottom: 0.25rem;
	}
	.lede {
		font-size: 1.15rem;
		margin: 0 0 1.5rem;
	}
	.games {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
		gap: 1rem;
	}
	section {
		position: relative;
	}
	section:hover {
		border-color: var(--accent);
	}
	h2 a::after {
		/* Makes the whole card clickable. */
		content: '';
		position: absolute;
		inset: 0;
	}
	p:last-child {
		margin-bottom: 0;
	}
</style>
