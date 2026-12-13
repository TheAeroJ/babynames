import { describe, expect, it } from 'vitest';
import {
	dealDecades,
	dealHigher,
	decadeList,
	decadeOf,
	decadePoints,
	higherGap,
	higherTopic,
	parseSeed,
	sample,
	seededRandom
} from './games';
import type { DecadeClues, TopRow } from './types';

const list = (sex: string, year: number) =>
	Array.from({ length: 24 }, (_, i) => (i === 0 ? `Both${year}` : `${sex}${year}n${i}`));
const years: [number, number] = [1880, 2025];
const allYears = Array.from({ length: 146 }, (_, i) => 1880 + i);
const pool: DecadeClues = {
	years,
	strong: 12,
	F: allYears.map((y) => list('F', y)),
	M: allYears.map((y) => list('M', y))
};

describe('seeds', () => {
	it('give the same numbers every time, spread over 0 to 1', () => {
		const a = seededRandom(7);
		const b = seededRandom(7);
		const numbers = Array.from({ length: 1000 }, a);
		expect(numbers).toEqual(Array.from({ length: 1000 }, b));
		expect(Math.min(...numbers)).toBeLessThan(0.01);
		expect(Math.max(...numbers)).toBeGreaterThan(0.99);
		expect(Math.max(...numbers)).toBeLessThan(1);
	});
	it('are read from the URL only if valid', () => {
		expect(parseSeed('42')).toBe(42);
		for (const bad of [null, '', '0', '-1', '1234567', 'x']) expect(parseSeed(bad)).toBeNull();
	});
	it('sample without repeats, and never more than there are', () => {
		expect(new Set(sample(seededRandom(1), [1, 2, 3, 4], 4)).size).toBe(4);
		expect(sample(seededRandom(1), [1, 2], 5)).toHaveLength(2);
	});
});

describe('Guess the Decade', () => {
	it('deals five different decades with different names, the same for the same seed', () => {
		expect(dealDecades(5, pool)).toEqual(dealDecades(5, pool));
		for (let seed = 1; seed <= 300; seed++) {
			const rounds = dealDecades(seed, pool);
			expect(new Set(rounds.map((r) => decadeOf(r.year))).size).toBe(5);
			for (const { year, clues } of rounds) {
				expect(year >= 1880 && year <= 2025).toBe(true);
				expect(new Set(clues.map((c) => c.name)).size).toBe(clues.length);
				expect(clues.length).toBeGreaterThanOrEqual(4);
			}
		}
	});
	it('lists every decade', () => {
		expect(decadeList(years)).toHaveLength(15);
		expect(decadeList(years).at(-1)).toBe(2020);
	});
	it('scores by distance in either direction', () => {
		expect([1950, 1960, 1940, 1970, 1980, 1990, 2020].map((g) => decadePoints(g, 1957))).toEqual([
			100, 60, 60, 30, 10, 0, 0
		]);
	});
});

describe('Higher or Lower', () => {
	const top = Array.from({ length: 100 }, (_, i): TopRow => [
		`N${i}`,
		Math.round(20000 / (1 + i / 5)),
		null
	]);
	it('deals two different names with a gap that suits the question', () => {
		for (let n = 0; n < 40; n++) {
			const topic = higherTopic(9, n, years);
			const { options } = dealHigher(9, n, topic, top);
			const [high, low] = [...options].sort((a, b) => b.count - a.count);
			const [min, max] = higherGap(n);
			expect(high.count / low.count).toBeGreaterThanOrEqual(min);
			expect(high.count / low.count).toBeLessThanOrEqual(max);
			expect(dealHigher(9, n, topic, top).options).toEqual(options);
		}
	});
	it('puts the more common name on either side', () => {
		const sides = Array.from({ length: 100 }, (_, n) => {
			const { options } = dealHigher(3, n, { year: 1990, sex: 'F' }, top);
			return options[0].count > options[1].count;
		});
		expect(sides.filter(Boolean).length).toBeGreaterThan(25);
		expect(sides.filter(Boolean).length).toBeLessThan(75);
	});
});
