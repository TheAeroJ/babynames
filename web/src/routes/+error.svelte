<script lang="ts">
	// SVELTE(KIT): +error.svelte is shown when a load function throws, e.g. error(404, ...).
	import SearchBox from '#lib/components/SearchBox.svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status === 404 ? 'Not found' : 'Error'} · Baby Names Explorer</title>
</svelte:head>

<h1>{page.status === 404 ? 'Page not found' : 'Something went wrong'}</h1>
<p>{page.error?.message}</p>
<p><a href={resolve('/')}>Go to the home page</a>, or look up a name:</p>
<div class="search"><SearchBox /></div>

<style>
	.search {
		max-width: 420px;
	}
</style>
