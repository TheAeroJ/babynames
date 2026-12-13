import { describe, expect, it } from 'vitest';
import { barsAt, parseRange, yearsAtTheTop, type RaceYears } from './race';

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
		expect(at(0).Mary).toEqual({ name: 'Mary', share: 0.6, place: 0 });
		expect(at(0).Anna.place).toBe(1);
		expect(at(1).Anna).toEqual({ name: 'Anna', share: 0.4, place: 0 });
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
