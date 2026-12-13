<!-- Names whose popularity rose and fell at the same times (worked out in the data build). -->
<script lang="ts">
	import type { Sex } from '#lib/types.ts';
	import { formatCompare, MAX_COMPARE } from '#lib/url.ts';
	import { resolve } from '$app/paths';

	let { name, sex, similar }: { name: string; sex: Sex; similar: string[] } = $props();

	// This name plus as many of the others as the compare chart has room for.
	let compared = $derived(
		[name, ...similar].slice(0, MAX_COMPARE).map((n, slot) => ({ name: n, sex, slot }))
	);
</script>

<section aria-labelledby="similar-heading">
	<h2 id="similar-heading">Similar histories</h2>
	<p class="muted">Names that rose and fell at the same times as {name}, most alike first.</p>
	<ul class="pills">
		{#each similar as other (other)}
			<li><a href={resolve('/name/[name]', { name: other })}>{other}</a></li>
		{/each}
	</ul>
	<p>
		<a href="{resolve('/compare')}?n={formatCompare(compared)}">See them on one chart →</a>
	</p>
</section>

<style>
	section {
		margin-top: 2rem;
	}
	p:last-child {
		margin: 0.75rem 0 0;
	}
</style>
