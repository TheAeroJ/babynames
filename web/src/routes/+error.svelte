<script lang="ts">
	// SVELTE(KIT): +error.svelte is shown when a load function throws, e.g. error(404, ...).
	import SearchBox from '#lib/components/SearchBox.svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { online } from 'svelte/reactivity/window';

	// SVELTE: `online.current` is a reactive version of navigator.onLine. Without a connection,
	// anything that hasn't been opened before can't be loaded (see src/service-worker).
	let offline = $derived(page.status !== 404 && online.current === false);
	let title = $derived(
		offline ? "You're offline" : page.status === 404 ? 'Page not found' : 'Something went wrong'
	);
</script>

<svelte:head>
	<title>{title} · Baby Names Explorer</title>
</svelte:head>

<h1>{title}</h1>
{#if offline}
	<p>This hasn't been opened on this device before, so there's no saved copy to show.</p>
{:else if page.status >= 500}
	<!-- In a site made of plain files, this nearly always means one couldn't be downloaded. -->
	<p>
		This page didn't load. The site may be out of reach right now, so try again in a little while.
	</p>
{:else}
	<p>{page.error?.message}</p>
{/if}
<p><a href={resolve('/')}>Go to the home page</a>, or look up a name:</p>
<div class="search"><SearchBox /></div>

<style>
	.search {
		max-width: 420px;
	}
</style>
