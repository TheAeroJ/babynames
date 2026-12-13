// The wording for a name's trend label. The label itself is worked out in the data build
// (src/babynames/trends.py).

import type { NameData, Sex, TrendKind } from './types';

export const TREND_LABEL: Record<TrendKind, string> = {
	classic: 'Classic',
	steady: 'Steady',
	rising: 'Rising',
	high: 'Near its peak',
	new: 'Newcomer',
	comeback: 'Comeback',
	falling: 'Falling',
	past: 'Past its peak',
	era: 'Of its era',
	fad: 'Fad',
	vintage: 'Vintage',
	gone: 'Out of use',
	flipped: 'Switched sides'
};

/** "early 1970s", "mid-1970s" or "late 1970s": a label describes an era, so an exact year would claim too much. */
export function aroundYear(year: number): string {
	const decade = `${Math.floor(year / 10) * 10}s`;
	const digit = year % 10;
	return digit <= 3 ? `early ${decade}` : digit <= 6 ? `mid-${decade}` : `late ${decade}`;
}

/** Babies of one sex given the name before `year`, and from then on. */
function splitAt(data: NameData, sex: Sex, year: number): [before: number, after: number] {
	const split: [number, number] = [0, 0];
	data[sex]?.c.forEach((count, i) => (split[data[sex]!.y0 + i < year ? 0 : 1] += count));
	return split;
}

/** One sentence explaining the label, or null if the name doesn't have one. */
export function trendSentence(data: NameData): string | null {
	if (!data.trend) return null;
	const [kind, year] = data.trend;
	const around = aroundYear(year);
	switch (kind) {
		case 'classic':
			return 'Among the 200 most popular names every year for at least a century.';
		case 'steady':
			return `Has kept a similar level of popularity since ${year}.`;
		case 'rising':
			return `Much more popular now than in ${year}.`;
		case 'high':
			return 'As popular now as it has ever been, or close to it.';
		case 'new':
			return `First listed in ${year}, and still going strong.`;
		case 'comeback':
			return `Once popular, scarce by the ${around}, and now back in fashion.`;
		case 'falling':
			return `Peaked in the ${around}, and has dropped sharply in the last ten years.`;
		case 'past':
			return `Most popular in the ${around}, and less common now.`;
		case 'era':
			return `Had its heyday in the ${around}, and is much rarer now.`;
		case 'fad':
			return `Shot up, peaked in the ${around}, and fell away just as fast.`;
		case 'vintage':
			return `A favorite of the ${around} that hasn't come back, so far.`;
		case 'gone':
			return `Last listed in ${year}. Since then, fewer than 5 babies a year of either sex.`;
		case 'flipped': {
			const [girlsBefore, girlsAfter] = splitAt(data, 'F', year);
			const [boysBefore, boysAfter] = splitAt(data, 'M', year);
			const toGirls =
				girlsAfter / (girlsAfter + boysAfter) > girlsBefore / (girlsBefore + boysBefore);
			return toGirls
				? `Given mostly to boys until the ${around}, and mostly to girls since.`
				: `Given mostly to girls until the ${around}, and mostly to boys since.`;
		}
	}
}
