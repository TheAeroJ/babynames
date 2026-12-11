// Name search: prefix matching with a small typo-tolerant fallback. Pure functions.

import type { SearchRow } from './types';

const total = (row: SearchRow) => row[1] + row[2];

/**
 * Names starting with the query, most popular first. If there are fewer than `limit`
 * prefix matches, fill up with names one typo away (for queries of 3+ letters).
 */
export function searchNames(rows: readonly SearchRow[], query: string, limit = 8): SearchRow[] {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	const prefix = rows.filter((r) => r[0].toLowerCase().startsWith(q));
	prefix.sort((a, b) => total(b) - total(a));
	if (prefix.length >= limit || q.length < 3) return prefix.slice(0, limit);

	const seen = new Set(prefix.map((r) => r[0]));
	const fuzzy = rows.filter((r) => !seen.has(r[0]) && editDistance(q, r[0].toLowerCase(), 1) <= 1);
	fuzzy.sort((a, b) => total(b) - total(a));
	return [...prefix, ...fuzzy].slice(0, limit);
}

/** "Did you mean…?" suggestions: the closest names by spelling, then popularity. */
export function suggestNames(rows: readonly SearchRow[], query: string, limit = 5): SearchRow[] {
	const q = query.trim().toLowerCase();
	const scored: [SearchRow, number][] = [];
	for (const r of rows) {
		const d = editDistance(q, r[0].toLowerCase(), 2);
		if (d <= 2) scored.push([r, d]);
	}
	scored.sort(([a, da], [b, db]) => da - db || total(b) - total(a));
	return scored.slice(0, limit).map(([r]) => r);
}

/**
 * Optimal string alignment distance (Levenshtein plus adjacent swaps), giving up early
 * once it's certain to exceed `max`. Returns max + 1 in that case.
 */
export function editDistance(a: string, b: string, max = Infinity): number {
	if (Math.abs(a.length - b.length) > max) return max + 1;
	let prev2: number[] = [];
	let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i];
		let rowMin = i;
		for (let j = 1; j <= b.length; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
				d = Math.min(d, prev2[j - 2] + 1);
			}
			cur.push(d);
			rowMin = Math.min(rowMin, d);
		}
		if (rowMin > max) return max + 1;
		prev2 = prev;
		prev = cur;
	}
	return Math.min(prev[b.length], max + 1);
}
