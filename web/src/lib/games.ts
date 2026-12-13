// The rules of the two games, as plain functions (tested in games.spec.ts).
//
// Every game is dealt from a number, its "seed", which is kept in the URL (?game=1234). The
// same seed always deals the same game, so sending someone the link challenges them to it.

import type { DecadeClues, Sex, TopRow } from './types';

/** A random number generator: each call gives a number from 0 up to 1. */
export type Random = () => number;

/** The same seed always gives the same run of numbers, unlike Math.random. (This is "mulberry32".) */
export function seededRandom(seed: number): Random {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), a | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
	};
}

const MAX_SEED = 1_000_000;
export const newSeed = () => 1 + Math.floor(Math.random() * (MAX_SEED - 1));

export function parseSeed(value: string | null): number | null {
	const seed = /^\d{1,6}$/.test(value ?? '') ? Number(value) : 0;
	return seed > 0 ? seed : null;
}

const randomInt = (random: Random, n: number) => Math.floor(random() * n);

/** `n` different items, in random order. */
export function sample<T>(random: Random, items: readonly T[], n: number): T[] {
	const left = [...items];
	return Array.from(
		{ length: Math.min(n, left.length) },
		() => left.splice(randomInt(random, left.length), 1)[0]
	);
}

// --- Guess the Decade ---

export const ROUNDS = 5;
const STRONG_PER_ROUND = 3;
const VAGUE_PER_ROUND = 2;

export interface Clue {
	name: string;
	sex: Sex;
}
export interface DecadeRound {
	year: number;
	clues: Clue[];
}

export const decadeOf = (year: number) => Math.floor(year / 10) * 10;

export function decadeList([first, last]: [number, number]): number[] {
	const start = decadeOf(first);
	return Array.from({ length: (decadeOf(last) - start) / 10 + 1 }, (_, i) => start + i * 10);
}

/** Five rounds, each from a different decade. */
export function dealDecades(seed: number, pool: DecadeClues): DecadeRound[] {
	const random = seededRandom(seed);
	const [first, last] = pool.years;
	return sample(random, decadeList(pool.years), ROUNDS).map((decade) => {
		const from = Math.max(first, decade);
		const year = from + randomInt(random, Math.min(last, decade + 9) - from + 1);
		const clues = (strong: boolean): Clue[] =>
			(['F', 'M'] as const).flatMap((sex) => {
				const names = pool[sex][year - first];
				return (strong ? names.slice(0, pool.strong) : names.slice(pool.strong)).map((name) => ({
					name,
					sex
				}));
			});
		const picked = sample(random, clues(true), STRONG_PER_ROUND);
		// A name can be on both the girls' and the boys' list. Don't show it twice.
		const vague = clues(false).filter((clue) => !picked.some((p) => p.name === clue.name));
		const all = [...picked, ...sample(random, vague, VAGUE_PER_ROUND)];
		const unique = all.filter((clue, i) => all.findIndex((c) => c.name === clue.name) === i);
		return { year, clues: sample(random, unique, unique.length) };
	});
}

/** Points by how many decades off the guess is: 100 for the right one, then 60, 30, 10 and 0. */
export function decadePoints(guess: number, year: number): number {
	return [100, 60, 30, 10][Math.abs(guess - decadeOf(year)) / 10] ?? 0;
}
export const MAX_DECADE_SCORE = 100 * ROUNDS;

// --- Higher or Lower ---

export interface HigherQuestion {
	year: number;
	sex: Sex;
	/** In the order shown. `rank` is the name's rank that year. */
	options: [HigherOption, HigherOption];
}
export interface HigherOption {
	name: string;
	count: number;
	rank: number;
}

/** The year and sex of question `n` (from 0). It's separate so the year's file can be loaded first. */
export function higherTopic(seed: number, n: number, [first, last]: [number, number]) {
	const random = questionRandom(seed, n);
	return {
		year: first + randomInt(random, last - first + 1),
		sex: (random() < 0.5 ? 'F' : 'M') as Sex
	};
}

// Each question gets its own generator, so it doesn't depend on the ones before it.
const questionRandom = (seed: number, n: number) => seededRandom(seed * 1000 + n);

/** How many times as common the bigger name is, as [at least, at most]. It gets closer as you go. */
export function higherGap(n: number): [number, number] {
	if (n < 3) return [4, Infinity];
	if (n < 7) return [2, 4];
	if (n < 12) return [1.5, 2];
	return [1.15, 1.5];
}

export function dealHigher(
	seed: number,
	n: number,
	topic: { year: number; sex: Sex },
	top: TopRow[]
): HigherQuestion {
	const random = questionRandom(seed + MAX_SEED, n);
	const options = top.map(([name, count], i): HigherOption => ({ name, count, rank: i + 1 }));
	const [min, max] = higherGap(n);
	const fits = (a: HigherOption, b: HigherOption) =>
		a.count >= b.count * min && a.count <= b.count * max;
	// Some names may have no partner with the right gap, so only choose from those that do.
	const bigger = options.filter((a) => options.some((b) => fits(a, b)));
	const [a] = sample(random, bigger, 1);
	const [b] = sample(
		random,
		options.filter((o) => fits(a, o)),
		1
	);
	return { ...topic, options: random() < 0.5 ? [a, b] : [b, a] };
}

// --- best scores ---

const key = (game: string) => `babynames:best:${game}`;

/** The player's best score so far on this device, or 0. */
export function bestScore(game: string): number {
	try {
		return Number(localStorage.getItem(key(game))) || 0;
	} catch {
		return 0; // storage can be blocked, for example in some private windows
	}
}

/** Save a finished game's score. Returns true if it beat an earlier best. */
export function recordScore(game: string, score: number): boolean {
	const best = bestScore(game);
	if (score <= best) return false;
	try {
		localStorage.setItem(key(game), String(score));
	} catch {
		// Not being able to save a best score shouldn't interrupt the game.
	}
	return best > 0;
}
