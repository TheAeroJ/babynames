import { describe, expect, it } from 'vitest';
import { cardContent } from './card';
import type { Family, Meta, NameData } from './types';

const meta = {
	years: [2000, 2003],
	totals: { F: [1000, 1000, 1000, 1000], M: [1000, 1000, 1000, 1000] }
} as Meta;
const ann: NameData = {
	F: { y0: 2001, c: [1000, 0, 400], r: [5, 0, 2] },
	M: { y0: 2000, c: [10], r: [900] },
	trend: ['fad', 2001]
};

describe('cardContent', () => {
	it('picks out the key numbers, from the sex with most babies', () => {
		const card = cardContent('Ann', ann, meta);
		expect(card.label).toBe('Fad');
		expect(card.facts).toEqual([
			{ value: '1,410', caption: 'babies since 2000' },
			{ value: '2001', caption: 'year with most babies' },
			{ value: '#2', caption: 'best rank, 2003' },
			{ value: '#2', caption: 'rank in 2003' }
		]);
		expect(card.peak).toEqual({ sex: 'F', index: 1 });
	});
	it('leaves out a sex too rare to see, and marks unlisted years', () => {
		expect(cardContent('Ann', ann, meta).lines).toEqual([
			{ sex: 'F', values: [null, 1000, null, 400] }
		]);
	});
	it('handles names with no label, not listed today, or added together', () => {
		const rare = cardContent('Bo', { M: ann.M }, meta);
		expect([rare.label, rare.sentence]).toEqual([null, 'Most were born around 2000.']);
		expect(rare.facts[3]).toEqual({ value: '—', caption: 'not listed in 2003' });
		const family: Family = {
			F: ann.F,
			members: [
				['Ann', 1400, 0],
				['Anne', 5, 0]
			]
		};
		expect(cardContent('Ann', family, meta).sentence).toBe('All 2 spellings together.');
	});
});
