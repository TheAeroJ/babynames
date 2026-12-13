<!-- The names behind a letter's share for one sex and year: a bar split between the most common
     names and all the others, then the same names as links. -->
<script lang="ts">
	import { formatCount, formatTenths } from '#lib/format.ts';
	import type { LetterNames, Sex } from '#lib/types.ts';
	import { resolve } from '$app/paths';

	interface Props {
		sex: Sex;
		names: LetterNames[Sex];
		year: number;
		firstYear: number;
		/** Babies per 1,000 of this sex with the letter that year. */
		share: number;
		isPeak: boolean;
	}
	let { sex, names, year, firstYear, share, isPeak }: Props = $props();

	let i = $derived(year - firstYear);
	let top = $derived(names.top[i]);
	let total = $derived(names.total[i]);
	let otherNames = $derived(names.names[i] - top.length);
	let otherBabies = $derived(total - top.reduce((sum, [, count]) => sum + count, 0));

	// Only called for shares above zero, so one that would round to "0%" says so instead.
	const percent = (perThousand: number) =>
		perThousand < 0.5 ? 'under 0.1%' : formatTenths(perThousand);
	const ofLetter = (count: number) => percent((1000 * count) / total);
	// The bar and its key run from the sex's color to a paler tint of it.
	const tint = (k: number) =>
		`color-mix(in oklab, var(--sex-${sex}) ${100 - k * 10}%, var(--surface))`;
</script>

<section aria-label={sex === 'F' ? 'Girls' : 'Boys'}>
	<h3>
		{sex === 'F' ? 'Girls' : 'Boys'} in {year}{isPeak ? ', the peak' : ''}
		{#if total}
			<span class="muted">
				{percent(share)} of all {sex === 'F' ? 'girls' : 'boys'}, split by name
			</span>
		{/if}
	</h3>
	{#if total === 0}
		<p class="muted">No names on record that year.</p>
	{:else}
		<!-- The list below says the same in words, so screen readers skip the bar. -->
		<div class="bar" aria-hidden="true">
			{#each top as [name, count], k (name)}
				<span style:flex-grow={count} style:background={tint(k)} title="{name}, {ofLetter(count)}"
				></span>
			{/each}
			{#if otherBabies}
				<span
					class="others"
					style:flex-grow={otherBabies}
					title="Other names, {ofLetter(otherBabies)}"
				></span>
			{/if}
		</div>
		<ul>
			{#each top as [name, count], k (name)}
				<li>
					<i style:background={tint(k)}></i>
					<a href={resolve('/name/[name]', { name })}>{name}</a>
					<span class="muted num">{ofLetter(count)}</span>
				</li>
			{/each}
			{#if otherBabies}
				<li>
					<i class="others"></i>
					{formatCount(otherNames)} other {otherNames === 1 ? 'name' : 'names'}
					<span class="muted num">{ofLetter(otherBabies)}</span>
				</li>
			{/if}
		</ul>
	{/if}
</section>

<style>
	section {
		margin-top: 1rem;
	}
	h3 {
		font-size: 1.05rem;
		margin-bottom: 0.4rem;
	}
	h3 span {
		margin-left: 0.35rem;
		font-family: var(--font-body);
		font-size: 0.875rem;
		font-weight: 400;
	}
	p {
		margin: 0;
	}
	.bar {
		display: flex;
		gap: 2px;
		height: 22px;
		border-radius: 6px;
		overflow: hidden;
	}
	.bar span {
		flex-basis: 0;
	}
	.others {
		background: var(--line);
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1.1rem;
		list-style: none;
		padding: 0;
		margin: 0.5rem 0 0;
		font-size: 0.9rem;
	}
	i {
		display: inline-block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 3px;
	}
</style>
