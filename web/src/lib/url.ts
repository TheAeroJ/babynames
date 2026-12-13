// View state lives in the URL (docs/DESIGN.md R-G2), so every view can be bookmarked and shared.

import { goto } from '$app/navigation';
import type { Metric, Sex } from './types';

const METRICS: Metric[] = ['count', 'perMillion', 'rank'];

/** The parts of a URL these helpers read. Matches both URL and SvelteKit's read-only page.url. */
interface UrlLike {
	pathname: string;
	searchParams: { get(name: string): string | null; toString(): string };
}

export function metricFrom(url: UrlLike, fallback: Metric = 'perMillion'): Metric {
	const m = url.searchParams.get('m');
	return METRICS.includes(m as Metric) ? (m as Metric) : fallback;
}

/** Change some query parameters in place: no new history entry, no scroll jump, focus kept. */
export function updateQuery(url: UrlLike, changes: Record<string, string | null>) {
	const params = new URLSearchParams(url.searchParams.toString());
	for (const [key, value] of Object.entries(changes)) {
		if (value === null) params.delete(key);
		else params.set(key, value);
	}
	const search = params.toString();
	return goto(url.pathname + (search ? `?${search}` : ''), {
		replace: true,
		reset: false
	});
}

/** A letter on the Discover page, and whether names start ("first") or end ("last") with it. */
export interface LetterChoice {
	end: 'first' | 'last';
	letter: string;
}

/** Parse ?letter=last-n, or null if it isn't valid. */
export function parseLetter(value: string | null): LetterChoice | null {
	const m = /^(first|last)-([a-z])$/.exec(value ?? '');
	return m && { end: m[1] as LetterChoice['end'], letter: m[2] };
}

/** Parse ?year=1990, or null if it isn't a year between the first and last. */
export function parseYear(value: string | null, [first, last]: [number, number]): number | null {
	const year = /^\d{4}$/.test(value ?? '') ? Number(value) : NaN;
	return year >= first && year <= last ? year : null;
}

export const MAX_COMPARE = 6;

/** One line on the compare chart. `slot` (0-5) picks its color and stays fixed while it's shown. */
export interface CompareEntry {
	name: string;
	sex: Sex;
	slot: number;
	/** Count every spelling in the name's family together. */
	all?: boolean;
}

/** Whether two entries draw the same line. The color doesn't matter. */
export const sameLine = (a: CompareEntry, b: CompareEntry) =>
	a.name === b.name && a.sex === b.sex && !a.all === !b.all;

/** Parse ?n=Emma-F-0,Aiden-M-1-all. A missing or clashing slot is replaced with the first free one. */
export function parseCompare(value: string | null): CompareEntry[] {
	const entries: CompareEntry[] = [];
	const used = new Set<number>();
	for (const part of (value ?? '').split(',')) {
		const m = /^([A-Za-z]{2,15})-([FM])(?:-([0-5]))?(-all)?$/.exec(part.trim());
		if (!m || entries.length >= MAX_COMPARE) continue;
		const name = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
		const sex = m[2] as Sex;
		const all = m[4] !== undefined;
		if (entries.some((e) => sameLine(e, { name, sex, slot: 0, all }))) continue;
		let slot = m[3] === undefined ? -1 : Number(m[3]);
		if (slot < 0 || used.has(slot)) slot = freeSlot(used);
		used.add(slot);
		entries.push({ name, sex, slot, ...(all && { all }) });
	}
	return entries;
}

export function formatCompare(entries: CompareEntry[]): string {
	return entries.map((e) => `${e.name}-${e.sex}-${e.slot}${e.all ? '-all' : ''}`).join(',');
}

export function freeSlot(used: ReadonlySet<number>): number {
	for (let s = 0; s < MAX_COMPARE; s++) if (!used.has(s)) return s;
	return -1;
}
