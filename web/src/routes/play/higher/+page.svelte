<script lang="ts">
	import HigherGame from '#lib/components/HigherGame.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Higher or Lower · Baby Names Explorer</title>
</svelte:head>

<h1>Higher or Lower</h1>
{#key data.seed}
	<HigherGame seed={data.seed} years={data.meta.years} />
{/key}
