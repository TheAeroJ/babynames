import { describe, expect, it } from 'vitest';
import { editDistance, searchNames, suggestNames } from './search';
import type { SearchRow } from './types';

const rows: SearchRow[] = [
	['Jacob', 0, 500],
	['Jackson', 0, 300],
	['Jade', 200, 10],
	['Jaden', 50, 400],
	['Jayden', 80, 900],
	['Kate', 100, 0]
];
const names = (r: SearchRow[]) => r.map((row) => row[0]);

describe('editDistance', () => {
	it('counts edits, including adjacent swaps as one', () => {
		expect(editDistance('jaden', 'jayden')).toBe(1);
		expect(editDistance('jcaob', 'jacob')).toBe(1);
		expect(editDistance('kate', 'jade')).toBe(2);
	});
	it('stops early past the limit', () => expect(editDistance('abcdef', 'uvwxyz', 1)).toBe(2));
});

describe('searchNames', () => {
	it('returns prefix matches, most popular first', () => {
		expect(names(searchNames(rows, 'ja', 3))).toEqual(['Jayden', 'Jacob', 'Jaden']);
	});
	it('is case-insensitive and ignores blank queries', () => {
		expect(names(searchNames(rows, 'KAT'))).toEqual(['Kate']);
		expect(searchNames(rows, '  ')).toEqual([]);
	});
	it('falls back to names one typo away', () => {
		expect(names(searchNames(rows, 'jcaob'))).toEqual(['Jacob']);
		expect(names(searchNames(rows, 'jadn'))).toEqual(['Jaden', 'Jade']); // Jaden has more births
	});
});

describe('suggestNames', () => {
	it('ranks by closeness, then popularity', () => {
		expect(names(suggestNames(rows, 'Jaiden', 3))).toEqual(['Jayden', 'Jaden', 'Jade']);
	});
});
