<script lang="ts">
	// SVELTE: a layout wraps every page below it. `children` is the current page, passed in
	// as a *snippet* (a reusable chunk of markup), and `{@render children()}` places it.
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// SVELTE: `$derived` recomputes whenever something it reads changes. Here that's the
	// current URL, which `page` from $app/state keeps up to date as you navigate.
	let isHome = $derived(page.route.id === '/');

	const links = [
		{ href: resolve('/discover'), label: 'Discover' },
		{ href: resolve('/year'), label: 'Years' },
		{ href: resolve('/compare'), label: 'Compare' },
		{ href: resolve('/play'), label: 'Play' },
		{ href: resolve('/about'), label: 'About' }
	];
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header>
	<div class="inner">
		<a class="logo" href={resolve('/')}>Baby Names <span>Explorer</span></a>
		<nav aria-label="Main">
			{#each links as link (link.href)}
				<a href={link.href} aria-current={page.url.pathname.startsWith(link.href) ? 'page' : undefined}
					>{link.label}</a
				>
			{/each}
		</nav>
		<!-- The home page has its own big search box, so the header one is hidden there. -->
		{#if !isHome}
			<div class="search"><SearchBox placeholder="Find a name" compact /></div>
		{/if}
	</div>
</header>

<main id="main">
	{@render children()}
</main>

<footer>
	<div class="inner muted">
		Data: U.S. Social Security Administration, names given to at least 5 babies of a sex in a year.
		<a href={resolve('/about')}>About the data</a>
	</div>
</footer>

<style>
	.skip {
		position: absolute;
		left: -999px;
	}
	.skip:focus {
		left: 1rem;
		top: 1rem;
		z-index: 10;
		background: var(--surface);
		padding: 0.5rem 1rem;
	}

	header {
		border-bottom: 1px solid var(--line);
		background: var(--surface);
	}
	.inner {
		max-width: var(--page-width);
		margin: 0 auto;
		padding: 0.75rem 16px;
		display: flex;
		align-items: center;
		gap: 1rem 1.5rem;
		flex-wrap: wrap;
	}
	.logo {
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 700;
		color: var(--ink);
		text-decoration: none;
	}
	.logo span {
		color: var(--accent);
	}
	nav {
		display: flex;
		gap: 1rem;
	}
	nav a {
		color: var(--ink-2);
		text-decoration: none;
		font-weight: 500;
	}
	nav a:hover,
	nav a[aria-current='page'] {
		color: var(--ink);
	}
	nav a[aria-current='page'] {
		text-decoration: underline;
		text-decoration-color: var(--accent);
		text-decoration-thickness: 2px;
		text-underline-offset: 6px;
	}
	.search {
		margin-left: auto;
		width: min(100%, 260px);
	}
	@media (max-width: 600px) {
		.search {
			margin-left: 0;
			width: 100%;
		}
	}

	main {
		max-width: var(--page-width);
		margin: 0 auto;
		padding: 1.5rem 16px 3rem;
		min-height: 70vh;
	}

	footer {
		border-top: 1px solid var(--line);
		font-size: 0.875rem;
	}
</style>
