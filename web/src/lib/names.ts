// Pure functions for working with name data. There's no Svelte here, so this file is
// easy to unit test (see names.spec.ts).

import type { Meta, Metric, NameData, Series, Sex } from './types';
import { SEXES } from './types';

/** Turn user input like " mARY " into the dataset's form ("Mary"), or null if it can't be a name. */
export function normalizeName(input: string): string | null {
	const s = input.trim();
	if (!/^[a-zA-Z]{2,15}$/.test(s)) return null;
	return s[0].toUpperCase() + s.slice(1).toLowerCase();
}

/** The shard file that holds a name: the longest shard key that is a prefix of the lowercased name. */
export function shardFor(name: string, shards: ReadonlySet<string>): string | null {
	const lower = name.toLowerCase();
	for (let k = lower.length; k >= 2; k--) {
		if (shards.has(lower.slice(0, k))) return lower.slice(0, k);
	}
	return null;
}

export function yearList(meta: Meta): number[] {
	const [first, last] = meta.years;
	return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** Count and rank for one year, or null if the name wasn't listed that year. */
export function atYear(series: Series | undefined, year: number): { count: number; rank: number } | null {
	if (!series) return null;
	const i = year - series.y0;
	const count = series.c[i];
	return count ? { count, rank: series.r[i] } : null;
}

/**
 * One value per year in the dataset (aligned with yearList), for charting.
 * null means "not listed that year", which the chart draws as a gap.
 */
export function metricValues(series: Series, sex: Sex, meta: Meta, metric: Metric): (number | null)[] {
	return yearList(meta).map((year, i) => {
		const point = atYear(series, year);
		if (!point) return null;
		if (metric === 'count') return point.count;
		if (metric === 'rank') return point.rank;
		return (point.count / meta.totals[sex][i]) * 1_000_000;
	});
}

/**
 * Social Security numbers began in late 1936. People born earlier are only in the records if
 * they applied later in life, so years before this are incomplete.
 */
export const FULL_RECORDS_FROM = 1937;

/** Which caveats (docs/DESIGN.md §2.3) apply to a chart of these series. */
export function chartCaveats(list: Series[], meta: Meta): { partialRecords: boolean; gaps: boolean } {
	return {
		partialRecords: list.some((s) => s.y0 < FULL_RECORDS_FROM),
		// A year missing in the middle, or at the end because the name is no longer listed.
		gaps: list.some((s) => s.c.includes(0) || s.y0 + s.c.length - 1 < meta.years[1])
	};
}

export interface SexStats {
	total: number;
	firstYear: number;
	lastYear: number;
	peak: { year: number; count: number; rank: number };
	/** The best (lowest) rank reached, and the first year it was reached. */
	bestRank: { year: number; rank: number };
	/** Rank in the most recent year of data, or null if not listed. */
	latestRank: number | null;
}

export function sexStats(series: Series, meta: Meta): SexStats {
	let total = 0;
	let peak = { year: series.y0, count: 0, rank: 0 };
	let bestRank = { year: series.y0, rank: Infinity };
	series.c.forEach((count, i) => {
		if (!count) return;
		const year = series.y0 + i;
		const rank = series.r[i];
		total += count;
		if (count > peak.count) peak = { year, count, rank };
		if (rank < bestRank.rank) bestRank = { year, rank };
	});
	return {
		total,
		firstYear: series.y0,
		lastYear: series.y0 + series.c.length - 1,
		peak,
		bestRank,
		latestRank: atYear(series, meta.years[1])?.rank ?? null
	};
}

export function totalBirths(data: NameData): number {
	return SEXES.reduce((sum, sex) => sum + (data[sex]?.c.reduce((a, b) => a + b, 0) ?? 0), 0);
}

/** Share of all births with this name that were female, from 0 to 1. */
export function femaleShare(data: NameData): number {
	const f = data.F?.c.reduce((a, b) => a + b, 0) ?? 0;
	const total = totalBirths(data);
	return total ? f / total : 0;
}

/** The sex this name was given to most often. */
export function dominantSex(data: NameData): Sex {
	return femaleShare(data) >= 0.5 ? 'F' : 'M';
}

/** The median birth year of everyone recorded with this name (both sexes). */
export function typicalBirthYear(data: NameData): number {
	const byYear = new Map<number, number>();
	for (const sex of SEXES) {
		data[sex]?.c.forEach((count, i) => {
			const year = data[sex]!.y0 + i;
			byYear.set(year, (byYear.get(year) ?? 0) + count);
		});
	}
	const half = totalBirths(data) / 2;
	let running = 0;
	for (const year of [...byYear.keys()].sort((a, b) => a - b)) {
		running += byYear.get(year)!;
		if (running >= half) return year;
	}
	throw new Error('typicalBirthYear: name has no births');
}
