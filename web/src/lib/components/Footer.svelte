<script lang="ts">
	// The footer on every page: who made the site, and where the data comes from.
	import { resolve } from '$app/paths';

	// Each icon is the outline of a 24×24 shape. They're drawn right in the page, so nothing is
	// loaded from these sites until somebody follows a link.
	const links = [
		{
			label: 'Photography',
			href: 'https://www.jaredmilesphoto.com',
			icon: 'M9 3 7.2 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'
		},
		{
			label: 'LinkedIn',
			href: 'https://www.linkedin.com/in/jared-miles/',
			icon: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'
		},
		{
			label: 'GitHub',
			href: 'https://github.com/TheAeroJ',
			icon: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'
		}
	];
</script>

<footer>
	<div class="inner">
		<div class="mine">
			<p>© {__BUILD_YEAR__} Jared Miles</p>
			<!-- SVELTE: the list is written once and repeated by `#each`, so adding a link means adding
			     one entry to `links` above. -->
			<ul aria-label="Jared Miles elsewhere">
				{#each links as link (link.href)}
					<li>
						<!-- rel="me" says these are the same person's pages. -->
						<a href={link.href} rel="me">
							<!-- Hidden from screen readers, because the label beside it says the same thing. -->
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d={link.icon} /></svg>
							{link.label}
						</a>
					</li>
				{/each}
			</ul>
		</div>
		<p>
			Data: U.S. Social Security Administration, names given to at least 5 babies of a sex in a
			year.
			<a href={resolve('/about')}>About the data</a>
		</p>
	</div>
</footer>

<style>
	footer {
		border-top: 1px solid var(--line);
		font-size: 0.875rem;
		color: var(--ink-2);
	}
	.inner {
		max-width: var(--page-width);
		margin: 0 auto;
		padding: 1rem 16px;
		display: grid;
		gap: 0.5rem;
	}
	.mine,
	ul {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.25rem;
	}
	p,
	ul {
		margin: 0;
	}
	ul {
		padding: 0;
		list-style: none;
	}
	li a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		/* Makes the links tall enough to tap comfortably. */
		padding: 0.4rem 0;
		color: inherit;
		text-decoration: none;
	}
	li a:hover {
		color: var(--ink);
		text-decoration: underline;
	}
	svg {
		width: 1rem;
		height: 1rem;
		fill: currentColor;
	}
</style>
