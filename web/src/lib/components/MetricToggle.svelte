<!-- A segmented control for choosing what the chart shows. Built from real radio buttons, so
     arrow keys and screen readers work without extra code. -->
<script lang="ts">
	import { METRIC_LABEL } from '#lib/format.ts';
	import type { Metric } from '#lib/types.ts';

	// SVELTE: `$bindable()` lets the parent write `bind:value={metric}`, so a change made here
	// flows back up to the parent's variable.
	let { value = $bindable() }: { value: Metric } = $props();

	const name = $props.id();
	const options: Metric[] = ['count', 'perMillion', 'rank'];
</script>

<fieldset>
	<legend class="visually-hidden">Show</legend>
	{#each options as option (option)}
		<label class:checked={value === option}>
			<input type="radio" {name} value={option} bind:group={value} />
			{METRIC_LABEL[option]}
		</label>
	{/each}
</fieldset>

<style>
	fieldset {
		display: inline-flex;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 3px;
		margin: 0;
		background: var(--surface);
	}
	label {
		padding: 0.3rem 0.9rem;
		border-radius: 999px;
		cursor: pointer;
		font-size: 0.9rem;
		color: var(--ink-2);
		white-space: nowrap;
	}
	label.checked {
		background: var(--accent);
		color: var(--surface);
		font-weight: 600;
	}
	label:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
</style>
