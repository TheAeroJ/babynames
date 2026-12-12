import type { Metric } from './types';

const integer = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export const formatCount = (n: number) => integer.format(Math.round(n));
export const formatCompact = (n: number) => compact.format(n);
export const formatPercent = (share: number) => `${Math.round(share * 100)}%`;
export const formatRank = (rank: number) => `#${integer.format(rank)}`;

export function formatPerMillion(n: number): string {
	if (n === 0) return '0';
	if (n >= 100) return integer.format(Math.round(n));
	if (n >= 1) return n.toFixed(1);
	return n.toPrecision(2);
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
