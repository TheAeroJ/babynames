<!-- The animated top-10 race: ten bars that grow, shrink and overtake as the years go by.
     The sums are in lib/race.ts; this component keeps the time and draws the bars. -->
<script lang="ts">
	import { FULL_RECORDS_FROM } from '#lib/names.ts';
	import { BARS, barsAt, yearsAtTheTop, type RaceYears } from '#lib/race.ts';
	import { resolve } from '$app/paths';
	import { prefersReducedMotion } from 'svelte/motion';

	interface Props {
		years: RaceYears;
		/** Babies recorded each year, for working out shares. */
		totals: number[];
		/** The year of years[0]. */
		firstYear: number;
		from: number;
		to: number;
	}
	let { years, totals, firstYear, from, to }: Props = $props();

	// Always one decimal, so the numbers don't change width while they're moving.
	const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

	const SPEEDS = { Slow: 1, Normal: 2, Fast: 5 }; // years per second

	/** The moment being shown. While playing it falls between years: 1985.5 is mid-1985. */
	// svelte-ignore state_referenced_locally
	let time = $state(from);
	let playing = $state(false);
	let speed = $state(SPEEDS.Normal);

	let year = $derived(Math.floor(time));
	let atEnd = $derived(time >= to);
	// With "reduce motion" turned on, show one still picture per year instead of gliding.
	let shown = $derived(prefersReducedMotion.current ? year : time);
	let bars = $derived(barsAt(shown - firstYear, years, totals));
	let longest = $derived(Math.max(...bars.map((b) => b.share)));
	let top = $derived([...bars].sort((a, b) => a.place - b.place).slice(0, BARS));
	let leaders = $derived(yearsAtTheTop(years, from - firstYear, year - firstYear));

	// Each name keeps one color for the whole race, given out in order of first appearance so
	// that names from the same era mostly differ.
	let colors = $derived.by(() => {
		const map = new Map<string, string>();
		for (const rows of years)
			for (const [name] of rows)
				if (!map.has(name)) map.set(name, `var(--series-${(map.size % 6) + 1})`);
		return map;
	});

	// SVELTE: an $effect runs after the page updates, and again when a value it read changes. This
	// one depends only on `playing`: values read later, inside `step`, don't count. The function
	// it returns cleans up, when `playing` changes or the component goes away.
	$effect(() => {
		if (!playing) return;
		let before = performance.now();
		let request = requestAnimationFrame(step);
		function step(now: number) {
			// Browsers pause animations in hidden tabs. Don't leap ahead on coming back.
			const seconds = Math.min(0.1, (now - before) / 1000);
			before = now;
			time = Math.min(to, time + seconds * speed);
			if (time >= to) playing = false;
			else request = requestAnimationFrame(step);
		}
		return () => cancelAnimationFrame(request);
	});

	function toggle() {
		if (!playing && atEnd) time = from;
		playing = !playing;
	}
	function scrub(to: number) {
		playing = false;
		time = to;
	}
</script>

<section class="card" aria-label="Race">
	<div class="controls">
		<button type="button" class="button primary" onclick={toggle}>
			{playing ? 'Pause' : atEnd && from !== to ? 'Play again' : 'Play'}
		</button>
		<input
			type="range"
			min={from}
			max={to}
			step="1"
			aria-label="Year"
			aria-valuetext="{year}: {top[0].name} first"
			bind:value={() => year, scrub}
		/>
		<label>
			Speed
			<select bind:value={speed}>
				{#each Object.entries(SPEEDS) as [label, value] (label)}<option {value}>
						{label}
					</option>{/each}
			</select>
		</label>
	</div>

	<!-- The bars stay in alphabetical order in the page and are only *moved* into place, because
	     moving an element within the page would cut its animation short. That order would make no
	     sense read aloud, so screen readers get the plain list below instead. -->
	<div class="race" style:--bars={BARS} aria-hidden="true">
		<!-- First, so the bars are drawn over it. -->
		<div class="year num">{year}</div>
		{#each bars as { name, share, place } (name)}
			{@const out = place >= BARS}
			<div class="bar" class:out style:--place={Math.min(place, BARS)}>
				<a href={resolve('/name/[name]', { name })} tabindex="-1">{name}</a>
				<span class="track">
					<span
						class="fill"
						style:width="{(share / longest) * 100}%"
						style:background={colors.get(name)}
					></span>
					<span class="num">{percent(share)}</span>
				</span>
			</div>
		{/each}
	</div>
	<!-- Updated only while paused, so it isn't a blur of announcements. -->
	{#if !playing}
		<ol class="visually-hidden" aria-label="Top {BARS} in {year}">
			{#each top as { name, share } (name)}<li>{name}, {percent(share)}</li>{/each}
		</ol>
	{/if}

	<p class="muted note">
		Share of babies of the same sex given each name. The longest bar always fills the width, so
		compare the percentages across years.
		{#if from < FULL_RECORDS_FROM}Records before {FULL_RECORDS_FROM} are incomplete.{/if}
	</p>
</section>

<p>
	<strong>Years at number one{atEnd ? '' : ' so far'}:</strong>
	{#each leaders.slice(0, 6) as [name, count], i (name)}
		{i ? ', ' : ''}<a href={resolve('/name/[name]', { name })}>{name}</a>
		<span class="num">{count}</span>
	{/each}
</p>
<p><a href={resolve('/year/[year]', { year: String(year) })}>All the names of {year} →</a></p>

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		margin-bottom: 1rem;
	}
	.controls button {
		min-width: 7.5rem;
	}
	input {
		flex: 1 1 180px;
		min-width: 0;
		height: 2rem;
		accent-color: var(--accent);
	}
	select {
		padding: 0.35rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
	}
	.race {
		--row: 2.4rem;
		position: relative;
		height: calc(var(--row) * var(--bars));
		overflow: hidden;
	}
	.bar {
		position: absolute;
		inset: 0 0 auto;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		height: var(--row);
		transform: translateY(calc(var(--place) * var(--row)));
		transition:
			transform 0.35s ease,
			opacity 0.35s ease;
	}
	.out {
		opacity: 0;
	}
	.bar a {
		flex: none;
		width: 6.5rem;
		overflow: hidden;
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--ink);
		font-weight: 600;
		text-decoration: none;
	}
	.bar a:hover {
		text-decoration: underline;
	}
	.track {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		/* Room for the percentage at the end of the longest bar. */
		padding-right: 3.5rem;
	}
	.fill {
		flex: none;
		height: 1.6rem;
		border-radius: 0 5px 5px 0;
	}
	.track .num {
		color: var(--ink-2);
		font-size: 0.9rem;
	}
	.year {
		position: absolute;
		right: 0;
		bottom: 0;
		font-family: var(--font-display);
		font-size: clamp(3rem, 12vw, 6rem);
		font-weight: 700;
		line-height: 1;
		color: var(--ink-2);
		opacity: 0.35;
		pointer-events: none;
	}
	.note {
		margin: 1rem 0 0;
		font-size: 0.875rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
