import { describe, expect, it } from 'vitest';
import { formatChange, formatTenths } from './format.ts';

describe('formatChange', () => {
	it('shows percentages below a doubling and multiples from there', () => {
		expect(formatChange(138, 100)).toBe('+38%');
		expect(formatChange(75, 100)).toBe('−25%');
		expect(formatChange(199, 100)).toBe('+99%');
		expect(formatChange(200, 100)).toBe('×2.0');
		expect(formatChange(4670, 100)).toBe('×47');
	});
});

it('formatTenths turns babies per 1,000 into a percentage', () => {
	expect([364, 80, 0].map(formatTenths)).toEqual(['36.4%', '8%', '0%']);
});
