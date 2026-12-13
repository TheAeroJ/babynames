// The sums behind the animated top-10 race (tested in race.spec.ts).

/**
 * One sex's race data: for each year, its most common names as [name, count], biggest first.
 * A name that wasn't in the year before's list also has its count from that year.
 */
export type RaceYears = [name: string, count: number, before?: number][][];

export const BARS = 10;

export interface Bar {
	name: string;
	/** Share of babies of that sex, from 0 to 1. */
	share: number;
	/** Babies given the name that year. */
	count: number;
	/** 0 is first place. Bars from BARS on are waiting just off the bottom of the chart. */
	place: number;
}

/**
 * The bars at a moment in time. `t` counts years from the start of the data and can fall between
 * two of them: 10.25 is a quarter of the way from the 11th year to the 12th. The bars come back
 * in alphabetical order, so that a name keeps its spot in the page while its place changes.
 */
export function barsAt(t: number, years: RaceYears, totals: number[]): Bar[] {
	const i = Math.min(years.length - 1, Math.max(0, Math.floor(t)));
	const next = Math.min(years.length - 1, i + 1);
	const part = Math.min(1, Math.max(0, t - i));
	const from = shares(years[i], totals[i]);
	const to = shares(years[next], totals[next]);
	// A name missing from one of the years was below that year's list. Use the last listed share.
	const fromFloor = Math.min(...from.values());
	const toFloor = Math.min(...to.values());
	const total = totals[i] + (totals[next] - totals[i]) * part;

	const bars = [...new Set([...from.keys(), ...to.keys()])].map((name) => {
		const a = from.get(name) ?? fromFloor;
		const b = to.get(name) ?? toFloor;
		const share = a + (b - a) * part;
		return { name, share, count: share * total, place: 0 };
	});
	[...bars]
		.sort((a, b) => b.share - a.share || (a.name < b.name ? -1 : 1))
		.forEach((bar, place) => (bar.place = place));
	return bars.sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** The numbers that can be shown beside each bar. */
export type Figure = 'percent' | 'count' | 'perMillion';
export const FIGURES: readonly Figure[] = ['percent', 'count', 'perMillion'];

const figureValue: Record<Figure, (bar: Bar) => number> = {
	percent: (bar) => bar.share * 100,
	count: (bar) => bar.count,
	perMillion: (bar) => bar.share * 1_000_000
};

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function formatFigure(figure: Figure, bar: Bar): string {
	const value = figureValue[figure](bar);
	// Always two decimals, so the number doesn't change width while it's moving.
	return figure === 'percent' ? `${value.toFixed(2)}%` : whole.format(value);
}

/**
 * For each name in year `i`, the shown figure that changed most since the year before.
 *
 * The percentage and births per million always change by the same proportion, so they count as
 * one, and births per million (the finer of the two) stands for both. That leaves the number of
 * babies against the name's share of them. Names have no entry if there's nothing to compare.
 */
export function biggestMovers(
	i: number,
	years: RaceYears,
	totals: number[],
	shown: readonly Figure[]
): Map<string, Figure> {
	const movers = new Map<string, Figure>();
	const share = shown.includes('perMillion') ? 'perMillion' : 'percent';
	if (i < 1 || !shown.includes('count') || !shown.includes(share)) return movers;
	const earlier = new Map(years[i - 1].map(([name, count]) => [name, count]));
	for (const [name, count, before = earlier.get(name)] of years[i]) {
		if (!before) continue;
		// Logarithms make halving and doubling changes of the same size.
		const countChange = Math.abs(Math.log(count / before));
		const shareChange = Math.abs(Math.log(count / totals[i] / (before / totals[i - 1])));
		movers.set(name, countChange > shareChange ? 'count' : share);
	}
	return movers;
}

/** ?show=percent.count. Anything missing or unknown shows all three. */
export function parseFigures(value: string | null): Figure[] {
	const asked = (value ?? '').split('.');
	const shown = FIGURES.filter((f) => asked.includes(f));
	return shown.length ? shown : [...FIGURES];
}

const shares = (rows: RaceYears[number], total: number) =>
	new Map(rows.map(([name, count]) => [name, count / total]));

/** How many years each name was number one from year `from` to year `to`, most first. */
export function yearsAtTheTop(
	years: RaceYears,
	from: number,
	to: number
): [name: string, years: number][] {
	const tally = new Map<string, number>();
	for (const [[name]] of years.slice(from, to + 1)) tally.set(name, (tally.get(name) ?? 0) + 1);
	return [...tally].sort((a, b) => b[1] - a[1]);
}

/** The race's settings in the URL: ?sex=M&from=1950&to=1990. Decades are given by their first year. */
export function parseRange(
	from: string | null,
	to: string | null,
	decades: number[]
): { from: number; to: number } {
	const valid = (value: string | null, fallback: number) =>
		decades.includes(Number(value)) ? Number(value) : fallback;
	const a = valid(from, decades[0]);
	const b = valid(to, decades[decades.length - 1]);
	return { from: Math.min(a, b), to: Math.max(a, b) };
}
