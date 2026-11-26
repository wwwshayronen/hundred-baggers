import type { Grade, MetricKey, SeriesPoint } from './index.ts';

/** Compound annual growth between the first and last positive values. */
export function cagr(xs: number[]): number | null {
  const pos = xs.filter((x) => x > 0);
  if (pos.length < 2) return null;
  return Math.pow(pos[pos.length - 1]! / pos[0]!, 1 / (pos.length - 1)) - 1;
}

export interface GradeContext {
  freeCashFlow?: { value: number | null; series?: SeriesPoint[] };
}

/** Rule-of-thumb grades for a 100-bagger hunter. Values use the units in METRIC_META. */
export function gradeMetric(key: MetricKey, v: number | null, ctx: GradeContext = {}): Grade {
  if (v === null) return 'ok';
  const band = (good: boolean, ok: boolean): Grade => (good ? 'good' : ok ? 'ok' : 'bad');
  switch (key) {
    case 'revenueGrowth': return band(v >= 20, v >= 10);
    case 'freeCashFlow': {
      const growth = cagr(ctx.freeCashFlow?.series?.map((p) => p.value) ?? []) ?? 0;
      return band(v > 0 && growth > 0.1, v > 0);
    }
    case 'roic': return band(v >= 15, v >= 8);
    case 'grossMargin': return band(v >= 50, v >= 30);
    case 'netCash': {
      const fcf = ctx.freeCashFlow?.value ?? 0;
      return band(v >= 0, fcf > 0 && -v < 3 * fcf);
    }
    case 'shareCount': return band(v <= 1, v <= 4);
    case 'insiderOwnership': return band(v >= 15, v >= 5);
    case 'marketCap': return band(v <= 1e9, v <= 5e9);
    case 'priceToFcf':
    case 'peRatio': return band(v <= 20, v <= 40);
  }
}
