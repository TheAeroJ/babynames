<script lang="ts">
	import DecadeGame from '#lib/components/DecadeGame.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Guess the Decade · Baby Names Explorer</title>
</svelte:head>

<h1>Guess the Decade</h1>
<!-- SVELTE: {#key} throws its contents away and starts them afresh whenever the value changes.
     Without it, a new game would carry on with the old game's score. -->
{#key data.seed}
	<DecadeGame rounds={data.rounds} meta={data.meta} />
{/key}
