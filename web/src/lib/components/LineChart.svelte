<!--
	A dependency-free SVG line chart for yearly series.

	- One value per year per series; null leaves a gap in the line.
	- Hover (or focus the chart and use ←/→, Home, End) to see every series' value for a year.
	- Up to 4 series get a direct label at the end of their line; a legend is always shown for 2+.
	- The data is also available as a table, for screen readers and anyone who prefers numbers.
-->
<script lang="ts" module>
	// SVELTE: code in a `module` script runs once, not per instance, and can export types.
	export interface ChartSeries {
		key: string;
		label: string;
		/** A CSS color, e.g. 'var(--sex-F)'. */
		color: string;
		values: (number | null)[];
	}
</script>

<script lang="ts">
	interface Props {
		series: ChartSeries[];
		/** The year of values[0]. */
		x0: number;
		/** 'log' suits ranks, which span 1 to 30,000+. */
		scale?: 'linear' | 'log';
		/** Put the smallest values at the top (rank 1 is best). */
		invert?: boolean;
		format: (value: number) => string;
		/** Describes the values, e.g. "Babies per year". Used for the table and screen readers. */
		valueLabel: string;
		height?: number;
		/** Tint the years before `before`, to mark them as less reliable. */
		shade?: { before: number; label: string };
		/** A year to mark on the chart. */
		marked?: number | null;
		/** Makes years pickable: called on a click or tap, or on Enter or Space. */
		onpick?: (year: number) => void;
	}
	let {
		series,
		x0,
		scale = 'linear',
		invert = false,
		format,
		valueLabel,
		height = 320,
		shade,
		marked = null,
		onpick
	}: Props = $props();

	// SVELTE: `bind:clientWidth` (below) writes the container's width into this variable, and
	// everything derived from it re-runs when the window is resized.
	let width = $state(640);
	let hover: number | null = $state(null);

	let showLabels = $derived(series.length <= 4);
	let margin = $derived({
		top: 14,
		right: showLabels ? Math.min(100, 20 + 7.5 * Math.max(...series.map((s) => s.label.length))) : 16,
		bottom: 28,
		left: 52
	});
	let plotW = $derived(Math.max(10, width - margin.left - margin.right));
	let plotH = $derived(height - margin.top - margin.bottom);
	let count = $derived(Math.max(2, ...series.map((s) => s.values.length)));

	let maxValue = $derived(
		Math.max(1, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null)))
	);
	// Linear scales get about four gridlines at round numbers (1, 2, 2.5 or 5 times a power of 10),
	// and the top of the scale is the first gridline above the largest value.
	let tickStep = $derived.by(() => {
		const raw = maxValue / 4;
		const power = 10 ** Math.floor(Math.log10(raw));
		return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => step >= raw)!;
	});
	let domainMax = $derived(
		scale === 'log' ? 10 ** Math.ceil(Math.log10(maxValue)) : tickStep * Math.ceil(maxValue / tickStep)
	);

	const x = (i: number) => margin.left + (i / (count - 1)) * plotW;
	function y(v: number): number {
		const t = scale === 'log' ? Math.log10(Math.max(1, v)) / Math.log10(domainMax) : v / domainMax;
		return margin.top + (invert ? t : 1 - t) * plotH;
	}

	// SVELTE: `$derived.by` takes a function, for derivations that need more than one expression.
	let yTicks = $derived.by(() => {
		if (scale === 'log') {
			const ticks = [];
			for (let v = 1; v <= domainMax; v *= 10) ticks.push(v);
			return ticks;
		}
		return Array.from({ length: Math.round(domainMax / tickStep) + 1 }, (_, i) => i * tickStep);
	});

	let xTicks = $derived.by(() => {
		const every = width < 520 ? 40 : 20;
		const ticks = [];
		for (let i = 0; i < count; i++) if ((x0 + i) % every === 0) ticks.push(i);
		return ticks;
	});

	/** SVG path data for one series, starting a new subpath after every gap. */
	function linePath(values: (number | null)[]): string {
		let d = '';
		let pen = false;
		values.forEach((v, i) => {
			if (v === null) {
				pen = false;
				return;
			}
			const px = x(i).toFixed(1);
			const py = y(v).toFixed(1);
			// A lone point between gaps becomes a zero-length segment, drawn as a dot by the round cap.
			d += pen ? `L${px},${py}` : `M${px},${py}l0,0`;
			pen = true;
		});
		return d;
	}

	const lastIndex = (values: (number | null)[]) => values.findLastIndex((v) => v !== null);

	// Direct labels sit at each line's last point. Nudge them apart so they don't overlap.
	let labels = $derived.by(() => {
		if (!showLabels) return [];
		const placed = series
			.map((s) => {
				const i = lastIndex(s.values);
				return i < 0 ? null : { key: s.key, label: s.label, i, y: y(s.values[i]!) };
			})
			.filter((l) => l !== null)
			.sort((a, b) => a.y - b.y);
		// Push overlapping labels down, then back up if the lowest has left the plot area.
		const gap = 16;
		for (let k = 1; k < placed.length; k++) {
			placed[k].y = Math.max(placed[k].y, placed[k - 1].y + gap);
		}
		const bottom = margin.top + plotH;
		for (let k = placed.length - 1; k >= 0; k--) {
			const limit = k === placed.length - 1 ? bottom : placed[k + 1].y - gap;
			placed[k].y = Math.min(placed[k].y, limit);
		}
		return placed;
	});

	function pointerToIndex(event: MouseEvent) {
		const rect = (event.currentTarget as SVGElement).getBoundingClientRect();
		const i = Math.round(((event.clientX - rect.left - margin.left) / plotW) * (count - 1));
		return Math.min(count - 1, Math.max(0, i));
	}

	function handleKeydown(event: KeyboardEvent) {
		const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 };
		if (event.key in moves) hover = Math.min(count - 1, Math.max(0, (hover ?? count - 1) + moves[event.key]));
		else if (event.key === 'Home') hover = 0;
		else if (event.key === 'End') hover = count - 1;
		else if (onpick && (event.key === 'Enter' || event.key === ' ')) onpick(x0 + (hover ?? count - 1));
		else return;
		event.preventDefault();
	}

	const show = (v: number | null | undefined) => (v === null || v === undefined ? 'not listed' : format(v));

	// What a screen reader announces as the highlighted year changes.
	let readout = $derived(
		hover === null
			? ''
			: `${x0 + hover}: ` +
				series.map((s) => `${s.label} ${show(s.values[hover!])}`).join(', ') +
				(shade && x0 + hover < shade.before ? `. ${shade.label}` : '')
	);
	let tooltipLeft = $derived(hover === null ? 0 : x(hover) > width - 200 ? x(hover) - 190 : x(hover) + 14);
</script>

<div class="chart" bind:clientWidth={width}>
	{#if series.length >= 2}
		<ul class="legend" aria-hidden="true">
			{#each series as s (s.key)}
				<li><span class="key" style:color={s.color}></span>{s.label}</li>
			{/each}
		</ul>
	{/if}

	<div class="plot">
		<!-- For keyboard and screen reader users the chart behaves like a slider over the years:
		     focus it, then use the arrow keys; each step announces every series' value. -->
		<svg
			{width}
			{height}
			role="slider"
			tabindex="0"
			aria-label="{valueLabel} by year"
			aria-valuemin={x0}
			aria-valuemax={x0 + count - 1}
			aria-valuenow={x0 + (hover ?? count - 1)}
			aria-valuetext={readout || undefined}
			class:pickable={onpick}
			onclick={(e) => onpick?.(x0 + pointerToIndex(e))}
			onpointermove={(e) => (hover = pointerToIndex(e))}
			onpointerleave={() => (hover = null)}
			onkeydown={handleKeydown}
			onfocus={() => (hover ??= count - 1)}
			onblur={() => (hover = null)}
		>
			{#if shade}
				<rect
					class="shade"
					x={margin.left}
					y={margin.top}
					width={x(shade.before - x0) - margin.left}
					height={plotH}
				/>
				<text class="shade-label" x={margin.left + 6} y={margin.top - 4}>{shade.label}</text>
			{/if}
			{#each yTicks as t (t)}
				<line class="grid" x1={margin.left} x2={margin.left + plotW} y1={y(t)} y2={y(t)} />
				<text class="tick" x={margin.left - 8} y={y(t)} dy="0.32em" text-anchor="end">
					{format(t)}
				</text>
			{/each}
			{#each xTicks as i (i)}
				<text class="tick" x={x(i)} y={height - 8} text-anchor="middle">{x0 + i}</text>
			{/each}

			{#each series as s (s.key)}
				<path class="line" d={linePath(s.values)} stroke={s.color} pathLength="1" />
				{@const end = lastIndex(s.values)}
				{#if end >= 0}
					<circle class="dot" cx={x(end)} cy={y(s.values[end]!)} r="4" fill={s.color} />
				{/if}
			{/each}

			{#each labels as l (l.key)}
				<text class="label" x={x(l.i) + 10} y={l.y} dy="0.32em">{l.label}</text>
			{/each}

			{#if marked !== null}
				{@const mx = x(marked - x0)}
				<line class="marked" x1={mx} x2={mx} y1={margin.top} y2={margin.top + plotH} />
			{/if}

			{#if hover !== null}
				<line class="crosshair" x1={x(hover)} x2={x(hover)} y1={margin.top} y2={margin.top + plotH} />
				{#each series as s (s.key)}
					{@const v = s.values[hover]}
					{#if v !== null && v !== undefined}
						<circle class="dot" cx={x(hover)} cy={y(v)} r="4.5" fill={s.color} />
					{/if}
				{/each}
			{/if}
		</svg>

		{#if hover !== null}
			<div class="tooltip" style:left="{tooltipLeft}px" aria-hidden="true">
				<div class="year">{x0 + hover}</div>
				{#each series as s (s.key)}
					<div class="row">
						<strong class="num">{show(s.values[hover])}</strong>
						<span class="muted"><span class="key" style:color={s.color}></span>{s.label}</span>
					</div>
				{/each}
				{#if shade && x0 + hover < shade.before}<div class="muted">{shade.label}</div>{/if}
			</div>
		{/if}
	</div>

	<details>
		<summary>Show the data as a table</summary>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Year</th>
						{#each series as s (s.key)}<th scope="col">{s.label}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each { length: count } as _, i (i)}
						{#if series.some((s) => s.values[i] != null)}
							<tr>
								<th scope="row">{x0 + i}</th>
								{#each series as s (s.key)}<td class="num">{show(s.values[i])}</td>{/each}
							</tr>
						{/if}
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</div>

<style>
	.chart {
		width: 100%;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		list-style: none;
		padding: 0;
		margin: 0 0 0.5rem;
		font-size: 0.875rem;
		color: var(--ink-2);
	}
	.plot {
		position: relative;
	}
	svg {
		display: block;
		overflow: visible;
		touch-action: pan-y;
	}
	svg:focus-visible {
		outline-offset: 4px;
	}
	.grid {
		stroke: var(--grid);
		stroke-width: 1;
	}
	.shade {
		fill: var(--shade);
	}
	.shade-label {
		fill: var(--ink-2);
		font-size: 11px;
	}
	.tick {
		fill: var(--ink-2);
		font-size: 12px;
	}
	.line {
		fill: none;
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
		/* Draw the line in when it first appears. pathLength="1" makes the dash maths simple. */
		stroke-dasharray: 1 1;
		animation: draw 0.9s ease-out both;
	}
	@keyframes draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	.dot {
		stroke: var(--surface);
		stroke-width: 2;
	}
	.label {
		fill: var(--ink);
		font-size: 13px;
		font-weight: 600;
	}
	.crosshair {
		stroke: var(--ink-2);
		stroke-width: 1;
	}
	.marked {
		stroke: var(--accent);
		stroke-width: 2;
		stroke-dasharray: 4 4;
	}
	.pickable {
		cursor: pointer;
	}
	.tooltip {
		position: absolute;
		top: 4px;
		min-width: 170px;
		pointer-events: none;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 8px;
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.12);
		padding: 0.5rem 0.7rem;
		font-size: 0.875rem;
	}
	.tooltip .year {
		font-weight: 700;
		margin-bottom: 0.2rem;
	}
	.tooltip .row {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
	}
	details {
		margin-top: 0.75rem;
		font-size: 0.875rem;
	}
	summary {
		cursor: pointer;
		color: var(--ink-2);
	}
	.table-wrap {
		max-height: 320px;
		overflow: auto;
		margin-top: 0.5rem;
	}
	table {
		border-collapse: collapse;
		width: 100%;
	}
	th,
	td {
		text-align: right;
		padding: 0.2rem 0.6rem;
		border-bottom: 1px solid var(--line);
	}
	thead th {
		position: sticky;
		top: 0;
		background: var(--surface);
	}
</style>
