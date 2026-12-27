import type { Metric } from '@hb/shared';
import { BarChart } from '../../charts/BarChart.tsx';
import { LineChart } from '../../charts/LineChart.tsx';
import { money, pct } from '../../lib/format.ts';

/** Charts whose bars are amounts of money (always US dollars). */
export const MONEY_CHARTS: Metric['key'][] = ['revenueGrowth', 'freeCashFlow', 'netCash'];

/** Picks the right chart type and number format for a metric's history. */
export function MetricChart({ metric }: { metric: Metric }) {
  const series = metric.series ?? [];
  if (series.length < 2) return null;
  const labels = series.map((p) => p.label);
  const values = series.map((p) => p.value);
  const aria = `${metric.label} by year`;

  switch (metric.key) {
    case 'revenueGrowth':
    case 'freeCashFlow':
    case 'netCash':
      return <BarChart labels={labels} values={values} format={(v) => money(v)} ariaLabel={aria} />;
    case 'shareCount':
      return <LineChart labels={labels} series={[{ name: 'Shares (millions)', color: 'var(--series-2)', values }]} format={(v) => `${v.toFixed(1)}M`} ariaLabel={aria} />;
    default:
      return <LineChart labels={labels} area series={[{ name: metric.label, color: 'var(--series-1)', values }]} format={(v) => pct(v)} ariaLabel={aria} />;
  }
}

export const chartTitle: Partial<Record<Metric['key'], string>> = {
  revenueGrowth: 'Sales per year',
  freeCashFlow: 'Free cash flow per year',
  roic: 'Return on capital',
  grossMargin: 'Gross margin',
  netCash: 'Cash minus debt',
  shareCount: 'Number of shares',
};
