import { describe, expect, it } from 'vitest';
import {
	barsAt,
	biggestMovers,
	formatFigure,
	parseFigures,
	parseRange,
	yearsAtTheTop,
	type Bar,
	type RaceYears
} from './race';

const years: RaceYears = [
	[
		['Mary', 60],
		['Anna', 20],
		['Ida', 10]
	],
	[
		['Anna', 80],
		['Mary', 40],
		['Zoe', 20]
	]
];
const totals = [100, 200];
const at = (t: number) => Object.fromEntries(barsAt(t, years, totals).map((b) => [b.name, b]));

describe('barsAt', () => {
	it('uses the real shares and places on a whole year', () => {
		expect(at(0).Mary).toEqual({ name: 'Mary', share: 0.6, count: 60, place: 0 });
		expect(at(0).Anna.place).toBe(1);
		expect(at(1).Anna).toEqual({ name: 'Anna', share: 0.4, count: 80, place: 0 });
	});
	it('moves steadily between years', () => {
		expect(at(0.5).Mary.share).toBeCloseTo(0.4);
		expect(at(0.5).Anna.share).toBeCloseTo(0.3);
	});
	it('brings names on and off at the bottom of the list', () => {
		expect(at(0).Zoe.share).toBeCloseTo(0.1);
		expect(at(0.999).Ida.share).toBeCloseTo(0.1);
		expect(at(1).Ida).toBeUndefined(); // gone once the next year begins
	});
	it('keeps names in a fixed order, with every place used once', () => {
		for (const t of [0, 0.3, 0.9, 1]) {
			const bars = barsAt(t, years, totals);
			expect(bars.map((b) => b.name)).toEqual([...bars.map((b) => b.name)].sort());
			expect(bars.map((b) => b.place).sort()).toEqual(bars.map((_, i) => i));
		}
	});
	it('stays within the data', () => {
		expect(at(5)).toEqual(at(1));
		expect(at(-1)).toEqual(at(0));
	});
});

it('yearsAtTheTop counts number ones in the range only', () => {
	expect(yearsAtTheTop([...years, years[1]], 0, 2)).toEqual([
		['Anna', 2],
		['Mary', 1]
	]);
	expect(yearsAtTheTop(years, 0, 0)).toEqual([['Mary', 1]]);
});

it('parseRange accepts listed decades and puts them in order', () => {
	const decades = [1880, 1890, 1900];
	expect(parseRange('1890', '1900', decades)).toEqual({ from: 1890, to: 1900 });
	expect(parseRange('1900', '1880', decades)).toEqual({ from: 1880, to: 1900 });
	expect(parseRange(null, 'x', decades)).toEqual({ from: 1880, to: 1900 });
});

describe('figures', () => {
	const bar = (share: number, count: number): Bar => ({ name: 'A', share, count, place: 0 });
	it('are formatted in their own units', () => {
		const b = bar(0.00834, 13544.4);
		expect([
			formatFigure('percent', b),
			formatFigure('count', b),
			formatFigure('perMillion', b)
		]).toEqual(['0.83%', '13,544', '8,340']);
	});
	it('single out what changed most since the year before', () => {
		// Births double. Mary keeps pace, so only the count moves; Anna's count stays put, so only
		// her share does. Zoe is new to the list but has last year's count.
		const boom: RaceYears = [
			[
				['Mary', 500],
				['Anna', 400]
			],
			[
				['Mary', 1000],
				['Anna', 400],
				['Zoe', 200, 100],
				['Eve', 90, 0]
			]
		];
		const all = ['percent', 'count', 'perMillion'] as const;
		expect(Object.fromEntries(biggestMovers(1, boom, [1000, 2000], all))).toEqual({
			Mary: 'count',
			Anna: 'perMillion',
			Zoe: 'count' // Eve wasn't recorded the year before, so has no entry
		});
		expect(biggestMovers(1, boom, [1000, 2000], ['percent', 'count']).get('Anna')).toBe('percent');
		// Nothing to choose between: the two shares move together, and 1880 has no year before.
		expect(biggestMovers(1, boom, [1000, 2000], ['percent', 'perMillion']).size).toBe(0);
		expect(biggestMovers(0, boom, [1000, 2000], all).size).toBe(0);
	});
	it('are read from the URL in a fixed order, with all three by default', () => {
		expect(parseFigures('count.percent')).toEqual(['percent', 'count']);
		expect(parseFigures(null)).toHaveLength(3);
		expect(parseFigures('nope')).toHaveLength(3);
	});
});
