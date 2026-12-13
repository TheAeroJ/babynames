import type { Metric } from './types';

const integer = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export const formatCount = (n: number) => integer.format(Math.round(n));
export const formatCompact = (n: number) => compact.format(n);
export const formatPercent = (share: number) => `${Math.round(share * 100)}%`;
/** A share given in babies per 1,000, as "36.4%". */
export const formatTenths = (perThousand: number) => `${+(perThousand / 10).toFixed(1)}%`;
export const formatRank = (rank: number) => `#${integer.format(rank)}`;

export function formatPerMillion(n: number): string {
	if (n === 0) return '0';
	if (n >= 100) return integer.format(Math.round(n));
	if (n >= 1) return n.toFixed(1);
	return n.toPrecision(2);
}

/** A change as "+38%", "−25%" or, from doubling upwards, "×2.7". */
export function formatChange(now: number, before: number): string {
	const ratio = now / before;
	if (ratio >= 1.995) return `×${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}`;
	const percent = Math.round((ratio - 1) * 100);
	return `${percent < 0 ? '−' : '+'}${Math.abs(percent)}%`;
}

export function formatMetric(metric: Metric, value: number): string {
	if (metric === 'rank') return formatRank(value);
	if (metric === 'perMillion') return formatPerMillion(value);
	return formatCount(value);
}

export const METRIC_LABEL: Record<Metric, string> = {
	count: 'Babies',
	perMillion: 'Per million births',
	rank: 'Rank'
};
