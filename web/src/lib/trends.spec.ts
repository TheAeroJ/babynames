import { describe, expect, it } from 'vitest';
import { aroundYear, trendSentence } from './trends';

describe('aroundYear', () => {
	it('names the part of the decade', () => {
		expect(aroundYear(1973)).toBe('early 1970s');
		expect(aroundYear(1974)).toBe('mid-1970s');
		expect(aroundYear(1999)).toBe('late 1990s');
		expect(aroundYear(2000)).toBe('early 2000s');
	});
});

describe('trendSentence', () => {
	const before = { y0: 1940, c: [90, 10], r: [1, 1] };
	const after = { y0: 1940, c: [10, 90], r: [1, 1] };

	it('says which way a name switched', () => {
		expect(trendSentence({ M: before, F: after, trend: ['flipped', 1941] })).toMatch(
			/boys until.*girls since/
		);
		expect(trendSentence({ F: before, M: after, trend: ['flipped', 1941] })).toMatch(
			/girls until.*boys since/
		);
	});
	it('is null for names without a label', () => expect(trendSentence({ F: before })).toBeNull());
});
