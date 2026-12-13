// Draws a name's share card: a picture with its trend, key numbers and chart, made in the
// browser with a <canvas>. No server is involved, and nothing is uploaded.

import { formatCount, formatRank } from './format.ts';
import { metricValues, sexStats, typicalBirthYear } from './names.ts';
import { TREND_LABEL, trendSentence } from './trends.ts';
import { SEXES, type Family, type Meta, type NameData, type Sex } from './types.ts';

/** 1200 by 630 is the shape most apps show pictures of links in. */
export const CARD = { width: 1200, height: 630 };

export interface CardContent {
	name: string;
	label: string | null;
	sentence: string;
	facts: { value: string; caption: string }[];
	/** Babies per year for each sex worth drawing, with null where the name isn't listed. */
	lines: { sex: Sex; values: (number | null)[] }[];
	peak: { sex: Sex; index: number };
	years: [number, number];
}

/** What to write on the card, for one spelling or a whole family added together. */
export function cardContent(name: string, data: NameData | Family, meta: Meta): CardContent {
	const spellings = 'members' in data ? data.members.length : 0;
	const trend = 'trend' in data ? data.trend : undefined;
	const stats = SEXES.flatMap((sex) => (data[sex] ? [{ sex, ...sexStats(data[sex], meta) }] : []));
	const main = stats.reduce((a, b) => (b.total > a.total ? b : a));
	const highest = Math.max(...stats.map((s) => s.peak.count));
	const sentence = spellings
		? `All ${spellings} spellings together.`
		: (trendSentence(data) ?? `Most were born around ${typicalBirthYear(data)}.`);
	return {
		name,
		label: trend ? TREND_LABEL[trend[0]] : null,
		sentence,
		facts: [
			{
				value: formatCount(stats.reduce((sum, s) => sum + s.total, 0)),
				caption: `babies since ${Math.min(...stats.map((s) => s.firstYear))}`
			},
			{ value: String(main.peak.year), caption: 'year with most babies' },
			{ value: formatRank(main.bestRank.rank), caption: `best rank, ${main.bestRank.year}` },
			{
				value: main.latestRank ? formatRank(main.latestRank) : '—',
				caption: main.latestRank ? `rank in ${meta.years[1]}` : `not listed in ${meta.years[1]}`
			}
		],
		// A sex that's a sliver of the total would only be a flat line along the bottom.
		lines: stats
			.filter((s) => s.peak.count >= 0.03 * highest)
			.map((s) => ({ sex: s.sex, values: metricValues(data[s.sex]!, s.sex, meta, 'count') })),
		peak: { sex: main.sex, index: main.peak.year - meta.years[0] },
		years: meta.years
	};
}

// The light theme's colors and fonts from app.css, so cards look the same whoever makes them.
const COLOR = {
	background: '#faf8f5',
	ink: '#191919',
	soft: '#5f5a54',
	line: '#e7e2da',
	accent: '#5b3fd6',
	F: '#f47230',
	M: '#257de0'
};
const DISPLAY = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
const BODY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MARGIN = 64;

export function drawCard(ctx: CanvasRenderingContext2D, card: CardContent) {
	const { width, height } = CARD;
	const right = width - MARGIN;
	const write = (text: string, x: number, y: number, font: string, color: string) => {
		ctx.font = font;
		ctx.fillStyle = color;
		ctx.fillText(text, x, y);
		return ctx.measureText(text).width;
	};

	ctx.fillStyle = COLOR.background;
	ctx.fillRect(0, 0, width, height);
	ctx.fillStyle = COLOR.accent;
	ctx.fillRect(0, 0, width, 12);

	// Site name, and the source of the numbers.
	const brand = write('Baby Names ', MARGIN, 66, `700 28px ${DISPLAY}`, COLOR.ink);
	write('Explorer', MARGIN + brand, 66, `700 28px ${DISPLAY}`, COLOR.accent);
	ctx.textAlign = 'right';
	write('Data: U.S. Social Security Administration', right, 64, `400 20px ${BODY}`, COLOR.soft);
	ctx.textAlign = 'left';

	// The trend label goes at the end of the name's line. Long names shrink to leave it room.
	ctx.font = `700 28px ${BODY}`;
	const pill = card.label ? ctx.measureText(card.label).width + 48 : 0;
	const size = fitText(ctx, card.name, width - 2 * MARGIN - (pill ? pill + 32 : 0), 128);
	const nameWidth = write(card.name, MARGIN, 180, `600 ${size}px ${DISPLAY}`, COLOR.ink);
	if (card.label) {
		const x = MARGIN + nameWidth + 32;
		ctx.strokeStyle = COLOR.accent;
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.roundRect(x, 130, pill, 52, 26);
		ctx.stroke();
		write(card.label, x + 24, 166, `700 28px ${BODY}`, COLOR.accent);
	}
	write(card.sentence, MARGIN, 248, `400 28px ${BODY}`, COLOR.soft);

	card.facts.forEach(({ value, caption }, i) => {
		const x = MARGIN + (i * (width - 2 * MARGIN)) / card.facts.length;
		write(value, x, 330, `600 50px ${DISPLAY}`, COLOR.ink);
		write(caption, x, 362, `400 22px ${BODY}`, COLOR.soft);
	});

	drawChart(ctx, card, { left: MARGIN, right, top: 426, bottom: 568 });
}

/** The largest font size up to `max` at which the text fits. */
function fitText(ctx: CanvasRenderingContext2D, text: string, room: number, max: number): number {
	ctx.font = `600 ${max}px ${DISPLAY}`;
	return Math.min(max, Math.floor((max * room) / ctx.measureText(text).width));
}

function drawChart(
	ctx: CanvasRenderingContext2D,
	{ lines, peak, years: [first, last] }: CardContent,
	box: { left: number; right: number; top: number; bottom: number }
) {
	const highest = Math.max(...lines.flatMap((l) => l.values.map((v) => v ?? 0)));
	const x = (i: number) => box.left + (i / (last - first)) * (box.right - box.left);
	const y = (v: number) => box.bottom - (v / highest) * (box.bottom - box.top);

	// A key at the top right, built from right to left.
	ctx.font = `400 20px ${BODY}`;
	ctx.textAlign = 'right';
	let end = box.right;
	for (const { sex } of [...lines].reverse()) {
		const word = sex === 'F' ? 'Girls' : 'Boys';
		ctx.fillStyle = COLOR.soft;
		ctx.fillText(word, end, box.top - 28);
		end -= ctx.measureText(word).width + 30;
		ctx.fillStyle = COLOR[sex];
		ctx.fillRect(end, box.top - 37, 22, 5);
		end -= 18;
	}
	ctx.fillStyle = COLOR.soft;
	ctx.fillText('Born each year:', end, box.top - 28);

	ctx.lineJoin = 'round';
	for (const { sex, values } of lines) {
		// Years not listed had fewer than 5 babies, so at this size they sit on the bottom edge.
		const trace = () => values.forEach((v, i) => ctx.lineTo(x(i), y(v ?? 0)));
		ctx.beginPath();
		ctx.moveTo(x(0), box.bottom);
		trace();
		ctx.lineTo(x(values.length - 1), box.bottom);
		ctx.globalAlpha = 0.15;
		ctx.fillStyle = COLOR[sex];
		ctx.fill();
		ctx.globalAlpha = 1;
		ctx.beginPath();
		trace();
		ctx.strokeStyle = COLOR[sex];
		ctx.lineWidth = 5;
		ctx.stroke();
	}

	ctx.fillStyle = COLOR.line;
	ctx.fillRect(box.left, box.bottom, box.right - box.left, 2);
	ctx.font = `400 20px ${BODY}`;
	ctx.fillStyle = COLOR.soft;
	for (let year = Math.ceil(first / 20) * 20; year <= last; year += 20) {
		ctx.textAlign = year === first ? 'left' : 'center';
		ctx.fillText(String(year), x(year - first), box.bottom + 32);
	}
	ctx.textAlign = 'left';

	const top = lines.find((l) => l.sex === peak.sex)!.values[peak.index]!;
	ctx.beginPath();
	ctx.arc(x(peak.index), y(top), 10, 0, 2 * Math.PI);
	ctx.fillStyle = COLOR[peak.sex];
	ctx.fill();
	ctx.strokeStyle = COLOR.background;
	ctx.lineWidth = 4;
	ctx.stroke();
}

export function makeCard(card: CardContent): Promise<Blob> {
	const canvas = document.createElement('canvas');
	// Twice the size, so it stays sharp on phones and when zoomed.
	canvas.width = CARD.width * 2;
	canvas.height = CARD.height * 2;
	const ctx = canvas.getContext('2d')!;
	ctx.scale(2, 2);
	drawCard(ctx, card);
	return new Promise((resolve, reject) =>
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no picture'))), 'image/png')
	);
}
