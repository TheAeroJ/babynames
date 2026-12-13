<script lang="ts">
	import FamilySection from '#lib/components/FamilySection.svelte';
	import NameChart from '#lib/components/NameChart.svelte';
	import ShareCard from '#lib/components/ShareCard.svelte';
	import SimilarNames from '#lib/components/SimilarNames.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import { formatCount, formatPercent, formatRank } from '#lib/format.ts';
	import { femaleShare, sexStats, totalBirths, typicalBirthYear, dominantSex } from '#lib/names.ts';
	import { TREND_LABEL, trendSentence } from '#lib/trends.ts';
	import { SEX_LABEL, SEXES, type Family, type Series, type Sex } from '#lib/types.ts';
	import { metricFrom, updateQuery } from '#lib/url.ts';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	// SVELTE(KIT): `data` is whatever +page.ts's load function returned, fully typed.
	let { data }: PageProps = $props();

	let latestYear = $derived(data.meta.years[1]);
	let metric = $derived(metricFrom(page.url));

	// Everything below is derived from `data`, so navigating from one name to another (which
	// gives this same component new data) updates the whole page.
	let found = $derived(data.data);
	const toLines = (source: Partial<Record<Sex, Series>>) =>
		SEXES.filter((sex) => source[sex]).map((sex) => ({
			key: sex,
			label: SEX_LABEL[sex],
			color: `var(--sex-${sex})`,
			sex,
			series: source[sex]!
		}));
	let lines = $derived(found ? toLines(found) : []);
	// ?all=1 charts every spelling in the family together.
	let combined = $derived(data.family !== null && page.url.searchParams.get('all') === '1');
	let stats = $derived(lines.map((l) => ({ sex: l.sex, ...sexStats(l.series, data.meta) })));
	let main = $derived(found ? stats.find((s) => s.sex === dominantSex(found))! : null);
	let share = $derived(found ? femaleShare(found) : 0);
	let shareText = $derived(
		share === 1
			? 'all female'
			: share === 0
				? 'all male'
				: share >= 0.995
					? 'almost all female'
					: share <= 0.005
						? 'almost all male'
						: share >= 0.5
					? `${formatPercent(share)} female`
					: `${formatPercent(1 - share)} male`
	);
</script>

<svelte:head>
	<title>{data.name} · Baby Names Explorer</title>
</svelte:head>

{#snippet combinedNote(family: Family)}
	<p class="muted note">
		Showing {family.members.length} spellings together, as if they were one name.
		{#if metric === 'rank'}The rank is where that total would place among single spellings.{/if}
	</p>
{/snippet}

{#if found && main}
	<header class="hero">
		<h1>{data.name}</h1>
		<p class="lede">
			<strong class="num">{formatCount(totalBirths(found))}</strong> babies named {data.name} since
			{Math.min(...stats.map((s) => s.firstYear))}, {shareText}. Most were born around
			<a href={resolve('/year/[year]', { year: String(typicalBirthYear(found)) })}
				>{typicalBirthYear(found)}</a
			>.
		</p>
		{#if found.trend}
			<p class="trend">
				<span class="badge">{TREND_LABEL[found.trend[0]]}</span>
				{trendSentence(found)}
				<a href="{resolve('/about')}#trends">How labels work</a>
			</p>
		{/if}
		<div class="share">
			<!-- The card shows what the chart shows: this spelling, or all of them. -->
			<ShareCard
				name={data.name}
				data={combined ? data.family! : found}
				meta={data.meta}
			/>
		</div>
	</header>

	<section class="tiles" aria-label="Highlights">
		<div class="tile card">
			<div class="label">Rank in {latestYear}</div>
			<div class="value num">{main.latestRank ? formatRank(main.latestRank) : '—'}</div>
			<div class="note muted">
				{main.latestRank ? `among ${SEX_LABEL[main.sex].toLowerCase()} names` : 'not listed'}
			</div>
		</div>
		<div class="tile card">
			<div class="label">Peak year</div>
			<div class="value num">
				<a href={resolve('/year/[year]', { year: String(main.peak.year) })}>{main.peak.year}</a>
			</div>
			<div class="note muted">{formatCount(main.peak.count)} babies</div>
		</div>
		<div class="tile card">
			<div class="label">Best rank</div>
			<div class="value num">{formatRank(main.bestRank.rank)}</div>
			<div class="note muted">first reached in {main.bestRank.year}</div>
		</div>
		<div class="tile card">
			<div class="label">Typical birth year</div>
			<div class="value num">{typicalBirthYear(found)}</div>
			<div class="note muted">half were born before, half after</div>
		</div>
	</section>

	<section class="card" aria-labelledby="chart-heading">
		<h2 id="chart-heading" class="visually-hidden">Popularity over time</h2>
		<!-- SVELTE: a "function binding" (getter, setter) lets the chart read the metric from the
		     URL and write changes back to the URL, instead of to a local variable. -->
		{#snippet chart(source: Partial<Record<Sex, Series>>)}
			<NameChart
				lines={toLines(source)}
				meta={data.meta}
				bind:metric={() => metric, (m) => updateQuery(page.url, { m: m === 'perMillion' ? null : m })}
			/>
		{/snippet}
		{#if data.family}
			<label class="combine">
				<input
					type="checkbox"
					bind:checked={() => combined, (on) => updateQuery(page.url, { all: on ? '1' : null })}
				/>
				Combine all spellings
			</label>
		{/if}
		{#if combined}
			{#await data.family then family}
				{@render chart(family ?? found)}
				{#if family}{@render combinedNote(family)}{/if}
			{:catch}
				{@render chart(found)}
				<p class="muted note">The other spellings didn't load, so this shows {data.name} alone.</p>
			{/await}
		{:else}
			{@render chart(found)}
		{/if}
	</section>

	{#if data.family}
		<FamilySection name={data.name} family={data.family} />
	{/if}

	{#if found.sim}
		<SimilarNames name={data.name} sex={main.sex} similar={found.sim} />
	{/if}

	<section class="details">
		<h2>By sex</h2>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<td></td>
						{#each stats as s (s.sex)}
							<th scope="col"><span class="key" style:color="var(--sex-{s.sex})"></span>{SEX_LABEL[s.sex]}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					<tr>
						<th scope="row">Babies</th>
						{#each stats as s (s.sex)}<td class="num">{formatCount(s.total)}</td>{/each}
					</tr>
					<tr>
						<th scope="row">First listed</th>
						{#each stats as s (s.sex)}<td class="num">{s.firstYear}</td>{/each}
					</tr>
					<tr>
						<th scope="row">Peak year</th>
						{#each stats as s (s.sex)}
							<td class="num">{s.peak.year} <span class="muted">({formatCount(s.peak.count)})</span></td>
						{/each}
					</tr>
					<tr>
						<th scope="row">Best rank</th>
						{#each stats as s (s.sex)}
							<td class="num">{formatRank(s.bestRank.rank)} <span class="muted">({s.bestRank.year})</span></td>
						{/each}
					</tr>
					<tr>
						<th scope="row">Rank in {latestYear}</th>
						{#each stats as s (s.sex)}
							<td class="num">{s.latestRank ? formatRank(s.latestRank) : 'not listed'}</td>
						{/each}
					</tr>
				</tbody>
			</table>
		</div>
		<p>
			<a href="{resolve('/compare')}?n={data.name}-{main.sex}-0{combined ? '-all' : ''}">Compare {data.name} with other names →</a>
		</p>
	</section>
{:else}
	<h1>No babies named “{data.name}” on record</h1>
	<p class="lede">
		The data only includes names given to at least 5 babies of the same sex in a year, so very rare
		names (and unusual spellings) don't appear.
	</p>
	{#if data.suggestions.length}
		<h2>Did you mean…</h2>
		<ul class="pills">
			{#each data.suggestions as row (row[0])}
				<li><a href={resolve('/name/[name]', { name: row[0] })}>{row[0]}</a></li>
			{/each}
		</ul>
	{/if}
	<div class="retry"><SearchBox label="Search again" /></div>
{/if}

<style>
	.hero h1 {
		font-size: clamp(2.75rem, 9vw, 4.5rem);
		margin-bottom: 0.25rem;
	}
	.lede {
		font-size: 1.15rem;
		max-width: 60ch;
		margin: 0 0 0.75rem;
	}
	.trend {
		max-width: 80ch;
		margin: 0 0 1.5rem;
	}
	.trend a {
		white-space: nowrap;
	}
	.badge {
		display: inline-block;
		margin-right: 0.35rem;
		padding: 0.15rem 0.7rem;
		border: 1px solid var(--accent);
		border-radius: 999px;
		color: var(--accent);
		font-weight: 700;
	}
	.share {
		margin: 0 0 1.5rem;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 0.75rem;
		margin-bottom: 1rem;
	}
	.tile {
		padding: 0.9rem 1rem;
	}
	.tile .label {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-2);
	}
	.tile .value {
		font-family: var(--font-display);
		font-size: 2rem;
		font-weight: 600;
	}
	.tile .value a {
		color: inherit;
	}
	.tile .note {
		font-size: 0.85rem;
	}
	.combine {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
		cursor: pointer;
	}
	.combine input {
		width: 1.1rem;
		height: 1.1rem;
		accent-color: var(--accent);
	}
	.note {
		margin: 0.75rem 0 0;
		font-size: 0.875rem;
	}
	.details {
		margin-top: 2rem;
	}
	.table-wrap {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		min-width: 320px;
	}
	th,
	td {
		padding: 0.45rem 1rem 0.45rem 0;
		border-bottom: 1px solid var(--line);
		text-align: left;
	}
	tbody th {
		font-weight: 500;
		color: var(--ink-2);
	}
	.retry {
		max-width: 420px;
		margin-top: 2rem;
	}
</style>
