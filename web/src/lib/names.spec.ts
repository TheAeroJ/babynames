import { describe, expect, it } from 'vitest';
import {
	atYear,
	chartCaveats,
	dominantSex,
	femaleShare,
	metricValues,
	normalizeName,
	sexStats,
	shardFor,
	typicalBirthYear
} from './names';
import type { Meta, NameData } from './types';

const meta: Meta = {
	schema: 1,
	version: 'test',
	source: '',
	vintage: '',
	familyShards: [],
	years: [2000, 2003],
	totals: { F: [1000, 2000, 2000, 4000], M: [1000, 1000, 1000, 1000] },
	distinct: { F: [1, 1, 1, 1], M: [1, 1, 1, 1] },
	shards: [],
	letters: []
};

// Female 2001-2003 with a gap in 2002; male only in 2000.
const ann: NameData = {
	F: { y0: 2001, c: [10, 0, 40], r: [5, 0, 2] },
	M: { y0: 2000, c: [5], r: [900] }
};

describe('chartCaveats', () => {
	const at = (y0: number, c: number[]) => ({ y0, c, r: c });
	it('flags years before full records', () => {
		expect(chartCaveats([at(1936, [5])], meta).partialRecords).toBe(true);
		expect(chartCaveats([at(1937, [5])], meta).partialRecords).toBe(false);
	});
	it('flags years missing in the middle or at the end, but not before the first', () => {
		expect(chartCaveats([at(2002, [5, 5])], meta).gaps).toBe(false);
		expect(chartCaveats([at(2001, [5, 0, 5])], meta).gaps).toBe(true);
		expect(chartCaveats([at(2001, [5, 5])], meta).gaps).toBe(true);
	});
});

describe('normalizeName', () => {
	it('fixes case and whitespace', () => expect(normalizeName('  mARY ')).toBe('Mary'));
	it('rejects non-letters and bad lengths', () => {
		expect(normalizeName('Ann-Marie')).toBeNull();
		expect(normalizeName('A')).toBeNull();
		expect(normalizeName('A'.repeat(16))).toBeNull();
	});
});

describe('shardFor', () => {
	const shards = new Set(['ma', 'mar', 'mary', 'mo']);
	it('picks the longest matching key', () => {
		expect(shardFor('Mary', shards)).toBe('mary');
		expect(shardFor('Maryann', shards)).toBe('mary');
		expect(shardFor('Marco', shards)).toBe('mar');
		expect(shardFor('Ma', shards)).toBe('ma');
		expect(shardFor('Mabel', shards)).toBe('ma');
	});
	it('returns null when nothing matches', () => expect(shardFor('Zed', shards)).toBeNull());
});

describe('series helpers', () => {
	it('reads a single year', () => {
		expect(atYear(ann.F, 2003)).toEqual({ count: 40, rank: 2 });
		expect(atYear(ann.F, 2002)).toBeNull(); // the gap
		expect(atYear(ann.F, 1999)).toBeNull(); // before the series starts
		expect(atYear(ann.F, 2010)).toBeNull(); // after it ends
	});

	it('aligns metric values with every year in the dataset', () => {
		expect(metricValues(ann.F!, 'F', meta, 'count')).toEqual([null, 10, null, 40]);
		expect(metricValues(ann.F!, 'F', meta, 'rank')).toEqual([null, 5, null, 2]);
		expect(metricValues(ann.F!, 'F', meta, 'perMillion')).toEqual([null, 5000, null, 10000]);
	});

	it('summarizes a series', () => {
		expect(sexStats(ann.F!, meta)).toEqual({
			total: 50,
			firstYear: 2001,
			lastYear: 2003,
			peak: { year: 2003, count: 40, rank: 2 },
			bestRank: { year: 2003, rank: 2 },
			latestRank: 2
		});
		expect(sexStats(ann.M!, meta).latestRank).toBeNull();
	});

	it('computes shares and the typical birth year', () => {
		expect(femaleShare(ann)).toBeCloseTo(50 / 55);
		expect(dominantSex(ann)).toBe('F');
		// 55 births: 5 in 2000, 10 in 2001, 40 in 2003, so the median falls in 2003.
		expect(typicalBirthYear(ann)).toBe(2003);
	});
});
