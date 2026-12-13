<!-- A LineChart wired up for name series: picks the right scale and number format for the
     chosen metric, so the name and compare pages only need to say *what* to plot. -->
<script lang="ts">
	import LineChart from './LineChart.svelte';
	import MetricToggle from './MetricToggle.svelte';
	import { formatMetric, METRIC_LABEL } from '#lib/format.ts';
	import { chartCaveats, FULL_RECORDS_FROM, metricValues } from '#lib/names.ts';
	import type { Meta, Metric, Series, Sex } from '#lib/types.ts';

	interface Line {
		key: string;
		label: string;
		color: string;
		sex: Sex;
		series: Series;
	}
	let { lines, meta, metric = $bindable('perMillion') }: { lines: Line[]; meta: Meta; metric?: Metric } =
		$props();

	let chartSeries = $derived(
		lines.map((l) => ({
			key: l.key,
			label: l.label,
			color: l.color,
			values: metricValues(l.series, l.sex, meta, metric)
		}))
	);

	let caveats = $derived(chartCaveats(lines.map((l) => l.series), meta));

	const descriptions: Record<Metric, string> = {
		count: 'Babies given the name each year.',
		perMillion:
			'Babies per million births of the same sex. This allows fair comparisons across eras with very different numbers of births.',
		rank: 'Popularity rank among names of the same sex that year (1 = most popular). Log scale.'
	};
</script>

<div class="controls">
	<MetricToggle bind:value={metric} />
	<p class="muted">{descriptions[metric]}</p>
</div>
<LineChart
	series={chartSeries}
	x0={meta.years[0]}
	scale={metric === 'rank' ? 'log' : 'linear'}
	invert={metric === 'rank'}
	format={(v) => formatMetric(metric, v)}
	valueLabel={METRIC_LABEL[metric]}
	shade={caveats.partialRecords ? { before: FULL_RECORDS_FROM, label: 'Partial records' } : undefined}
/>
{#if caveats.partialRecords || caveats.gaps}
	<ul class="caveats muted">
		{#if caveats.partialRecords}
			<li>
				<strong>Before {FULL_RECORDS_FROM}</strong> (shaded), many births were never recorded by Social
				Security, especially boys'. Baby counts from those years are too low.
			</li>
		{/if}
		{#if caveats.gaps}
			<li>
				<strong>Breaks in a line</strong>, or a line that stops early, are years when fewer than 5
				babies of that sex got the name. The source leaves those out.
			</li>
		{/if}
	</ul>
{/if}

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin-bottom: 1rem;
	}
	.caveats {
		margin: 0.75rem 0 0;
		padding: 0;
		list-style: none;
		font-size: 0.875rem;
	}
	p {
		margin: 0;
		font-size: 0.875rem;
		flex: 1 1 240px;
	}
</style>
