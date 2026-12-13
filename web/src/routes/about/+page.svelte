<script lang="ts">
	import { formatCount } from '#lib/format.ts';
	import { SITE_URL } from '$app/env/public';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let [first, last] = $derived(data.meta.years);
	let total = $derived(
		data.meta.totals.F.reduce((a, b) => a + b, 0) + data.meta.totals.M.reduce((a, b) => a + b, 0)
	);
	let vintage = $derived(
		new Date(`${data.meta.vintage}T00:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' })
	);
</script>

<svelte:head>
	<title>About the data · Baby Names Explorer</title>
</svelte:head>

<article>
	<h1>About the data</h1>

	<p>
		All the numbers here come from the U.S. Social Security Administration's
		<a href="https://www.ssa.gov/oact/babynames/limits.html">national baby name data</a>, tabulated
		from Social Security records as of {vintage}. It covers {first}–{last}: {formatCount(total)}
		babies in all.
	</p>

	<h2>What the data includes</h2>
	<ul>
		<li>
			<strong>Babies with a Social Security number.</strong> These are registrations, not all births.
			Before about 1937, many people only applied for a number as adults, so the early years count far
			fewer people, and men are especially undercounted.
		</li>
		<li>
			<strong>Names given to at least 5 babies of the same sex in a year.</strong> To protect privacy,
			rarer names are left out of that year entirely. Totals are therefore a little low, and rare names
			can have gaps.
		</li>
		<li>
			<strong>Exact spellings.</strong> Aiden, Aidan and Ayden are counted as separate names. Name pages
			also show an estimate of which spellings belong together.
		</li>
		<li>
			<strong>A few entries that aren't really names.</strong> Some are stand-ins such as “Infant”, “Unnamed”
			and “Unknown”. Others were cut short: in 1989, some names stop after eight letters, so 1,082 boys
			are listed as “Christop”. We show these as they appear in the source, but leave them out of the
			risers, fallers and new names on the year pages.
		</li>
		<li>
			<strong>Female and male only.</strong> That's how the source records sex.
		</li>
	</ul>
	<p>It says nothing about meanings, origins, ethnicity or region, so this site doesn't either.</p>

	<h2>How the numbers are calculated</h2>
	<dl>
		<dt>Babies</dt>
		<dd>The number of babies of one sex given the name in a year.</dd>
		<dt>Per million births</dt>
		<dd>
			Babies with the name for every million babies of the same sex recorded that year. The number
			of recorded births changes a lot over time (about 200,000 in {first} versus over 3 million today),
			so this is the fairest way to compare eras.
		</dd>
		<dt>Rank</dt>
		<dd>
			The name's position among names of the same sex that year, as published by SSA. Ties are
			broken alphabetically.
		</dd>
		<dt>Biggest risers and fallers</dt>
		<dd>
			For each name, we compare its share of births with the year before, then divide the change by
			how much a name that common would be expected to vary by chance (statisticians call this a
			z-score). Going by rank or percentage alone would fill the lists with rare names, where a few
			extra babies look like a huge jump. Names need to be in the top 1,000 in at least one of the
			two years, and listed in both.
		</dd>
		<dt>Spellings</dt>
		<dd>
			Our own estimate; SSA doesn't group names. Two spellings are grouped when they sound alike,
			were popular at the same times, and were given to a similar mix of girls and boys. Each is
			compared with the family's most common spelling, and some families are corrected by hand.
			Nicknames (Kate and Katie) and forms from other languages (John and Juan) stay separate.
			Spellings with fewer than 100 babies in total aren't grouped.
		</dd>
		<dt id="trends">Trend labels</dt>
		<dd>
			Each name with at least 1,000 babies gets one label, from the shape of its popularity curve
			(babies per million births, averaged over five years). The first one that fits is used:
			<ul>
				<li><strong>Switched sides:</strong> went from mostly one sex to mostly the other.</li>
				<li><strong>Classic:</strong> in the top 200 every year for the last 100 years.</li>
				<li><strong>Out of use:</strong> not listed at all in the last ten years.</li>
				<li>
					<strong>Comeback:</strong> was popular, fell to a third of that or less, then at least tripled.
				</li>
				<li>
					<strong>Fad:</strong> spent 12 years or less near its peak, and has since lost three quarters
					of it.
				</li>
				<li>
					<strong>Newcomer:</strong> first listed in the last 40 years, and still at half its peak or
					more.
				</li>
				<li><strong>Rising:</strong> at least 50% more popular than ten years ago.</li>
				<li>
					<strong>Vintage</strong> and <strong>Of its era:</strong> a quarter of its peak or less. Vintage
					names peaked by 1940.
				</li>
				<li><strong>Falling:</strong> down by a third or more in ten years.</li>
				<li><strong>Steady:</strong> no big swings in 60 years.</li>
				<li><strong>Near its peak</strong> and <strong>Past its peak:</strong> everything else.</li>
			</ul>
		</dd>
		<dt>Similar histories</dt>
		<dd>
			Names for the same sex whose popularity curves have nearly the same shape, whatever their
			height. Near-ties go to the better-known name. Other spellings of the name itself are left
			out, and only names with at least 5,000 babies are suggested.
		</dd>
		<dt>Typical birth year</dt>
		<dd>
			The median birth year of everyone recorded with the name: half were born earlier, half later.
			It doesn't account for how many of them are still alive.
		</dd>
	</dl>

	{#if SITE_URL}
		<h2>Privacy</h2>
		<p>
			There are no accounts, ads or cookies. Visits are counted with
			<a href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics</a>, which
			records things like the pages opened (including which names), the country, the kind of
			browser, and the site a visitor came from. Game scores stay in your own browser.
		</p>
	{/if}

	<p class="muted">Data version {data.meta.version}.</p>
</article>

<style>
	article {
		max-width: 68ch;
	}
	h1 {
		font-size: 2.5rem;
	}
	h2 {
		margin-top: 2rem;
	}
	li {
		margin-bottom: 0.5rem;
	}
	dt {
		font-weight: 700;
		margin-top: 0.75rem;
	}
	dd {
		margin-left: 0;
	}
</style>
