import type { Grade, MetricKey, SeriesPoint } from '@hb/shared';
import type { Fundamentals } from './FundamentalsProvider.ts';

export interface RawMetric {
  value: number | null;
  series?: SeriesPoint[];
}
export type RawMetrics = Partial<Record<MetricKey, RawMetric>>;

const last = (xs: number[]) => (xs.length ? xs[xs.length - 1]! : null);
const pct = (x: number) => Math.round(x * 1000) / 10;

/** Compound annual growth between the first and last positive values. */
export function cagr(xs: number[]): number | null {
  const pos = xs.filter((x) => x > 0);
  if (pos.length < 2) return null;
  return Math.pow(pos[pos.length - 1]! / pos[0]!, 1 / (pos.length - 1)) - 1;
}

/** Turns raw statements into the numbers the app shows. Pure + unit-testable. */
export function computeMetrics(f: Fundamentals): RawMetrics {
  const s = (values: number[], scale = 1): SeriesPoint[] =>
    f.years.map((label, i) => ({ label, value: (values[i] ?? 0) / scale }));

  const grossMargins = f.revenue.map((r, i) => (r > 0 ? pct((f.grossProfit[i] ?? 0) / r) : 0));
  const roics = f.years.map((_, i) => {
    const invested = (f.totalDebt[i] ?? 0) + (f.equity[i] ?? 0) - (f.cash[i] ?? 0);
    const nopat = (f.operatingIncome[i] ?? 0) * (1 - (f.taxRate[i] ?? 0.21));
    return invested > 0 ? pct(nopat / invested) : 0;
  });
  const netCash = f.years.map((_, i) => (f.cash[i] ?? 0) - (f.totalDebt[i] ?? 0));
  const growth = cagr(f.revenue);
  const shareGrowth = cagr(f.dilutedShares);
  const fcf = last(f.freeCashFlow);
  const ni = last(f.netIncome);

  return {
    revenueGrowth: { value: growth === null ? null : pct(growth), series: s(f.revenue) },
    freeCashFlow: { value: fcf, series: s(f.freeCashFlow) },
    roic: { value: last(roics), series: f.years.map((label, i) => ({ label, value: roics[i]! })) },
    grossMargin: { value: last(grossMargins), series: f.years.map((label, i) => ({ label, value: grossMargins[i]! })) },
    netCash: { value: last(netCash), series: s(netCash) },
    shareCount: { value: shareGrowth === null ? null : pct(shareGrowth), series: s(f.dilutedShares, 1e6) },
    marketCap: { value: f.marketCap },
    priceToFcf: { value: f.marketCap && fcf && fcf > 0 ? Math.round((f.marketCap / fcf) * 10) / 10 : null },
    peRatio: { value: f.marketCap && ni && ni > 0 ? Math.round((f.marketCap / ni) * 10) / 10 : null },
  };
}

/** Rule-of-thumb grades for a 100-bagger hunter. */
export function gradeMetric(key: MetricKey, v: number | null, all: RawMetrics): Grade {
  if (v === null) return 'ok';
  const band = (good: boolean, ok: boolean): Grade => (good ? 'good' : ok ? 'ok' : 'bad');
  switch (key) {
    case 'revenueGrowth': return band(v >= 20, v >= 10);
    case 'freeCashFlow': return band(v > 0 && (cagr(all.freeCashFlow?.series?.map((p) => p.value) ?? []) ?? 0) > 0.1, v > 0);
    case 'roic': return band(v >= 15, v >= 8);
    case 'grossMargin': return band(v >= 50, v >= 30);
    case 'netCash': {
      const fcf = all.freeCashFlow?.value ?? 0;
      return band(v >= 0, fcf > 0 && -v < 3 * fcf);
    }
    case 'shareCount': return band(v <= 1, v <= 4);
    case 'insiderOwnership': return band(v >= 15, v >= 5);
    case 'marketCap': return band(v <= 1e9, v <= 5e9);
    case 'priceToFcf':
    case 'peRatio': return band(v <= 20, v <= 40);
  }
}
