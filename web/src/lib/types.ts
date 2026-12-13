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

/**
 * A name in a Discover story. F and M are small popularity curves on one scale, from 0 to 100
 * (the name's highest point), with one value for every `sparkYears` years.
 */
export type StoryRow = { name: string } & Partial<Record<Sex, number[]>>;
/** What `year` means depends on the story: the peak, the low point, the switch or the last listing. */
export type DatedStoryRow = StoryRow & { year: number };

/** data/stories.json (see src/babynames/stories.py). Lists by year start at years[0]. */
export interface Stories {
	years: [number, number];
	sparkYears: number;
	variety: {
		/** Babies per 1,000 given one of the 10 (or 100) most common names. */
		top10: Record<Sex, number[]>;
		top100: Record<Sex, number[]>;
		/** How many names it takes to cover half of all babies. */
		half: Record<Sex, number[]>;
	};
	letters: {
		/** Babies per 1,000 whose name starts (or ends) with each letter, a to z. */
		first: Record<Sex, Record<string, number[]>>;
		last: Record<Sex, Record<string, number[]>>;
		/** Average number of letters in a baby's name. */
		length: Record<Sex, number[]>;
	};
	fads: DatedStoryRow[];
	comebacks: DatedStoryRow[];
	flipped: { toFemale: number; toMale: number; names: (DatedStoryRow & { now: Sex })[] };
	/** `latest` is the number of girls and boys in the latest year. */
	unisex: (StoryRow & { latest: [number, number] })[];
	gone: DatedStoryRow[];
}

/** data/letters/{first|last}-{letter}.json: the names with that letter, in lists by year. */
export type LetterNames = Record<
	Sex,
	{
		/** Up to 8 of the most common, as [name, count]. */
		top: [name: string, count: number][][];
		/** How many different names have the letter, and how many babies got one of them. */
		names: number[];
		total: number[];
	}
>;

/** data/games/decade.json: by year, names whose popularity was most concentrated around it. */
export type DecadeClues = {
	years: [number, number];
	/** The first `strong` names in each list are the best clues; the rest are vaguer. */
	strong: number;
} & Record<Sex, string[][]>;

export type Metric = 'count' | 'perMillion' | 'rank';
