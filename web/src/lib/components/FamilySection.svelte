<!-- The other spellings of a name, with how common each one is. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatCompact } from '#lib/format.ts';
	import type { Family } from '#lib/types.ts';

	let { name, family }: { name: string; family: Promise<Family | null> } = $props();

	const FIRST = 12;
	let showAll = $state(false);
</script>

<section aria-labelledby="family-heading">
	<h2 id="family-heading">Spellings</h2>
	{#await family}
		<p class="muted">Loading spellings…</p>
	{:then found}
		{#if found}
			<p class="muted">
				{found.members.length} spellings we group as one name. This is an estimate, based on how names sound
				and when they were popular. <a href={resolve('/about')}>How it works</a>
			</p>
			<ul>
				{#each showAll ? found.members : found.members.slice(0, FIRST) as [member, f, m] (member)}
					<li>
						<a
							href={resolve('/name/[name]', { name: member })}
							aria-current={member === name ? 'page' : undefined}
						>
							{member} <span class="num">{formatCompact(f + m)}</span>
						</a>
					</li>
				{/each}
			</ul>
			{#if found.members.length > FIRST}
				<button type="button" aria-expanded={showAll} onclick={() => (showAll = !showAll)}>
					{showAll ? 'Show fewer' : `Show all ${found.members.length}`}
				</button>
			{/if}
		{/if}
	{:catch}
		<p class="muted">The other spellings didn't load. Reload the page to try again.</p>
	{/await}
</section>

<style>
	section {
		margin-top: 2rem;
	}
	p {
		max-width: 62ch;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		list-style: none;
		padding: 0;
		margin: 0;
	}
	li a {
		display: inline-block;
		padding: 0.35rem 0.9rem;
		border: 1px solid transparent;
		border-radius: 999px;
		background: var(--accent-soft);
		text-decoration: none;
		font-weight: 600;
	}
	li a[aria-current] {
		background: none;
		border-color: var(--accent);
	}
	li span {
		margin-left: 0.25rem;
		font-weight: 400;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	button {
		margin-top: 0.75rem;
		background: none;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.35rem 1rem;
		cursor: pointer;
	}
	button:hover {
		border-color: var(--accent);
	}
</style>
