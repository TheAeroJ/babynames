<!-- A tiny popularity chart with no axes, to show a name's shape at a glance. It's decoration
     for a link to the full chart, so screen readers skip it. -->
<script lang="ts">
	import { SEXES, type StoryRow } from '#lib/types.ts';

	let { row }: { row: StoryRow } = $props();

	const WIDTH = 100;
	const HEIGHT = 30;

	function path(values: number[]): string {
		const step = WIDTH / (values.length - 1);
		return (
			'M' +
			values.map((v, i) => `${(i * step).toFixed(1)},${HEIGHT - (v / 100) * HEIGHT}`).join('L')
		);
	}
	// Leave out a sex so rare for this name that its line would lie flat on the bottom edge.
	let shown = $derived(SEXES.filter((sex) => row[sex]?.some((v) => v >= 3)));
</script>

<!-- preserveAspectRatio="none" stretches the drawing to fill its box, and non-scaling-stroke
     (in the styles) keeps the line's thickness even while it stretches. -->
<svg viewBox="0 -2 {WIDTH} {HEIGHT + 4}" preserveAspectRatio="none" aria-hidden="true">
	{#each shown as sex (sex)}
		<path d={path(row[sex]!)} stroke="var(--sex-{sex})" />
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: 48px;
		border-bottom: 1px solid var(--line);
	}
	path {
		fill: none;
		stroke-width: 2;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
</style>
