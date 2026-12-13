import { describe, expect, it } from 'vitest';
import { formatCompare, metricFrom, parseCompare, parseLetter, parseYear } from './url';

describe('metricFrom', () => {
	it('reads a valid metric and falls back otherwise', () => {
		expect(metricFrom(new URL('http://x/?m=rank'))).toBe('rank');
		expect(metricFrom(new URL('http://x/?m=nope'))).toBe('perMillion');
		expect(metricFrom(new URL('http://x/'), 'count')).toBe('count');
	});
});

describe('compare URL state', () => {
	it('round-trips entries with their color slots', () => {
		const value = 'Emma-F-2,Liam-M-0';
		expect(formatCompare(parseCompare(value))).toBe(value);
	});

	it('keeps a name and its whole family apart', () => {
		const value = 'Aiden-M-0,Aiden-M-1-all';
		expect(parseCompare(value)).toEqual([
			{ name: 'Aiden', sex: 'M', slot: 0 },
			{ name: 'Aiden', sex: 'M', slot: 1, all: true }
		]);
		expect(formatCompare(parseCompare(value))).toBe(value);
		expect(parseCompare('aiden-M-all,Aiden-M-3-all')).toHaveLength(1);
	});

	it('normalizes case and fills in missing or clashing slots', () => {
		expect(parseCompare('emma-F,LIAM-M-0,Noah-M-0')).toEqual([
			{ name: 'Emma', sex: 'F', slot: 0 },
			{ name: 'Liam', sex: 'M', slot: 1 },
			{ name: 'Noah', sex: 'M', slot: 2 }
		]);
	});

	it('drops invalid parts, duplicates, and anything past six', () => {
		expect(parseCompare('Emma-X,Emma-F,Emma-F,,A-F')).toEqual([
			{ name: 'Emma', sex: 'F', slot: 0 }
		]);
		const many = ['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff', 'Gg'].map((n) => `${n}-F`).join(',');
		expect(parseCompare(many)).toHaveLength(6);
		expect(parseCompare(null)).toEqual([]);
	});
});

describe('parseLetter', () => {
	it('reads a valid choice and rejects anything else', () => {
		expect(parseLetter('last-n')).toEqual({ end: 'last', letter: 'n' });
		for (const bad of [null, '', 'last-', 'middle-n', 'last-N', 'last-nn'])
			expect(parseLetter(bad)).toBeNull();
	});
});

it('parseYear only accepts years in the data', () => {
	expect(parseYear('1990', [1880, 2025])).toBe(1990);
	for (const bad of [null, '', '1879', '2026', '19x0'])
		expect(parseYear(bad, [1880, 2025])).toBeNull();
});
