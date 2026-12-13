// Shapes of the JSON files written by the Python pipeline (src/babynames/build.py).

export type Sex = 'F' | 'M';
export const SEXES: readonly Sex[] = ['F', 'M'];
export const SEX_LABEL: Record<Sex, string> = { F: 'Female', M: 'Male' };

/** data/meta.json */
export interface Meta {
	schema: number;
	/** Hash of all data files; changes whenever any of them does. */
	version: string;
	source: string;
	vintage: string;
	/** [first year, last year], inclusive. */
	years: [number, number];
	/** Sum of all listed births, per sex, one entry per year starting at years[0]. */
	totals: Record<Sex, number[]>;
	/** Number of distinct names, per sex, one entry per year. */
	distinct: Record<Sex, number[]>;
	/** Shard keys; see shardFor() in names.ts. */
	shards: string[];
	/** The same, for families/*.json. */
	familyShards: string[];
	/** First letters that have a search/{letter}.json file. */
	letters: string[];
}

/** One name's history for one sex. c[i] and r[i] are the count and rank in year y0 + i; 0 = not listed. */
export interface Series {
	y0: number;
	c: number[];
	r: number[];
}

/** A name's series for each sex it has been given to. */
export type NameData = Partial<Record<Sex, Series>> & {
	/** The most common spelling in this name's family, if it has one. */
	fam?: string;
	/** A label for the name's history, and the year it hinges on. Very rare names don't have one. */
	trend?: [kind: TrendKind, year: number];
	/** Up to 8 names whose popularity rose and fell at the same times, most alike first. */
	sim?: string[];
};

/** See describe() in src/babynames/trends.py. */
export type TrendKind =
	| 'classic'
	| 'steady'
	| 'rising'
	| 'high'
	| 'new'
	| 'comeback'
	| 'falling'
	| 'past'
	| 'era'
	| 'fad'
	| 'vintage'
	| 'gone'
	| 'flipped';

/**
 * Spellings grouped as one name (families/*.json), most common first. The series add all the
 * spellings together; their ranks are where that total would place among single spellings.
 */
export interface Family extends Partial<Record<Sex, Series>> {
	members: SearchRow[];
}

/** search/*.json rows: [name, total female births, total male births]. */
export type SearchRow = [name: string, f: number, m: number];

/** [name, count, previous year's rank or null if not listed then]. Rank is the row's position. */
export type TopRow = [name: string, count: number, prevRank: number | null];
/** data/years/{year}-{sex}.json rows, in rank order. Only the top 1,000 have a previous rank. */
export type YearNameRow = [name: string, count: number, prevRank?: number | null];
/** [name, count, previous year's count] */
export type MoverRow = [name: string, count: number, prevCount: number];
/** [name, count] */
export type DebutRow = [name: string, count: number];

/** data/years/{year}.json. Climbers, fallers and debuts are null for the first year. */
export interface YearSummary {
	year: number;
	total: Record<Sex, number>;
	distinct: Record<Sex, number>;
	top: Record<Sex, TopRow[]>;
	climbers: Record<Sex, MoverRow[] | null>;
	fallers: Record<Sex, MoverRow[] | null>;
	debuts: Record<Sex, DebutRow[] | null>;
}

export type Metric = 'count' | 'perMillion' | 'rank';
