import type { Grade, MetricKey } from '@hb/shared';

/**
 * "What good looks like" for each number, as plain rules a beginner can read next to the value.
 * The thresholds mirror `gradeMetric` in @hb/shared (benchmark.test.ts keeps the two in step).
 */
export interface Band { grade: Grade; text: string }

export interface ScaleSpec {
  /** Ends of the ruler, in the metric's unit. Values outside are pinned to the edge. */
  min: number;
  max: number;
  /** Where Okay begins and where Strong begins (in the metric's unit). */
  okAt: number;
  goodAt: number;
  /** 'up' = higher is better; 'down' = lower is better. */
  better: 'up' | 'down';
  /** Spread the ruler on a log scale (company size). */
  log?: boolean;
  /** Short tick labels for the two boundaries. */
  okLabel: string;
  goodLabel: string;
}

export interface Benchmark {
  /** One short line for the tile: "Strong at 20%+ a year". */
  short: string;
  /** Strong / Okay / Weak rules, best first. */
  bands: Band[];
  /** A ruler only where a single number decides the grade. */
  scale?: ScaleSpec;
}

const B = (good: string, ok: string, bad: string): Band[] => [
  { grade: 'good', text: good },
  { grade: 'ok', text: ok },
  { grade: 'bad', text: bad },
];

export const BENCHMARKS: Record<MetricKey, Benchmark> = {
  revenueGrowth: {
    short: 'Strong at 20%+ a year',
    bands: B('20% a year or more', '10–20% a year', 'Under 10% a year'),
    scale: { min: 0, max: 40, okAt: 10, goodAt: 20, better: 'up', okLabel: '10%', goodLabel: '20%' },
  },
  freeCashFlow: {
    short: 'Strong if positive and growing',
    bands: B('Positive and growing 10%+ a year', 'Positive, but not growing fast', 'Negative — it burns cash'),
  },
  roic: {
    short: 'Strong at 15%+',
    bands: B('15% or more', '8–15%', 'Under 8%'),
    scale: { min: 0, max: 30, okAt: 8, goodAt: 15, better: 'up', okLabel: '8%', goodLabel: '15%' },
  },
  grossMargin: {
    short: 'Strong at 50%+',
    bands: B('50% or more', '30–50%', 'Under 30%'),
    scale: { min: 0, max: 80, okAt: 30, goodAt: 50, better: 'up', okLabel: '30%', goodLabel: '50%' },
  },
  netCash: {
    short: 'Strong with no net debt',
    bands: B('More cash than debt', 'Some debt, payable in under 3 years of free cash flow', 'More debt than that'),
  },
  shareCount: {
    short: 'Strong at 1% a year or less',
    bands: B('1% a year or less (or shrinking)', '1–4% a year', 'Over 4% a year'),
    scale: { min: -2, max: 8, okAt: 4, goodAt: 1, better: 'down', okLabel: '4%', goodLabel: '1%' },
  },
  insiderOwnership: {
    short: 'Strong at 15%+',
    bands: B('15% or more', '5–15%', 'Under 5%'),
    scale: { min: 0, max: 40, okAt: 5, goodAt: 15, better: 'up', okLabel: '5%', goodLabel: '15%' },
  },
  marketCap: {
    short: 'Strong under $1B',
    bands: B('Under $1B — room to grow 100×', '$1B–$5B', 'Over $5B — 100× gets much harder'),
    scale: { min: 50e6, max: 50e9, okAt: 5e9, goodAt: 1e9, better: 'down', log: true, okLabel: '$5B', goodLabel: '$1B' },
  },
  priceToFcf: {
    short: 'Strong at 20× or less',
    bands: B('20× or less — a fair-to-cheap price', '20–40× — you pay for quality', 'Over 40× — a lot of hope is priced in'),
    scale: { min: 0, max: 60, okAt: 40, goodAt: 20, better: 'down', okLabel: '40×', goodLabel: '20×' },
  },
  peRatio: {
    short: 'Strong at 20× or less',
    bands: B('20× or less — a fair-to-cheap price', '20–40× — you pay for quality', 'Over 40× — a lot of hope is priced in'),
    scale: { min: 0, max: 60, okAt: 40, goodAt: 20, better: 'down', okLabel: '40×', goodLabel: '20×' },
  },
};

/** Position (0–1) of a value on a ruler, pinned to the ends. */
export function scalePos(s: Pick<ScaleSpec, 'min' | 'max' | 'log'>, v: number): number {
  const f = (x: number) => (s.log ? Math.log10(Math.max(x, 1)) : x);
  const p = (f(v) - f(s.min)) / (f(s.max) - f(s.min));
  return Math.min(1, Math.max(0, p));
}

export interface Zone { grade: Grade; from: number; to: number }

/** The ruler's colored zones, left to right, as 0–1 fractions. */
export function scaleZones(s: ScaleSpec): Zone[] {
  const ok = scalePos(s, s.okAt);
  const good = scalePos(s, s.goodAt);
  return s.better === 'up'
    ? [{ grade: 'bad', from: 0, to: ok }, { grade: 'ok', from: ok, to: good }, { grade: 'good', from: good, to: 1 }]
    : [{ grade: 'good', from: 0, to: good }, { grade: 'ok', from: good, to: ok }, { grade: 'bad', from: ok, to: 1 }];
}

/** True when the value sits beyond the ruler's ends (shown with an arrow). */
export function offScale(s: ScaleSpec, v: number): 'low' | 'high' | null {
  return v < s.min ? 'low' : v > s.max ? 'high' : null;
}
