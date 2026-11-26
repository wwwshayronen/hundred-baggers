/**
 * Portfolio simulator for a 10-stock 100-bagger portfolio.
 *
 * Each scenario says how the 10 stocks end up after 20 years, in buckets:
 * wiped out (0×), flat (1×), solid (5×), big winner (20×), 100-bagger (100×).
 * Each bucket compounds smoothly toward its 20-year multiple; wiped-out
 * stocks fade to zero over the first 10 years. Monthly additions are
 * invested at the portfolio's value at that moment.
 */

export const OUTCOMES = [
  { key: 'zero', label: 'Wiped out', multiple: 0 },
  { key: 'flat', label: 'Went nowhere', multiple: 1 },
  { key: 'x5', label: 'Solid · 5×', multiple: 5 },
  { key: 'x20', label: 'Big winner · 20×', multiple: 20 },
  { key: 'x100', label: '100-bagger · 100×', multiple: 100 },
] as const;

export type OutcomeKey = (typeof OUTCOMES)[number]['key'];
export type Mix = Record<OutcomeKey, number>;
export type ScenarioId = 'worst' | 'mediocre' | 'best';

export interface Scenario {
  id: ScenarioId;
  name: string;
  mix: Mix;
}

export interface SimInputs {
  start: number;
  monthly: number;
  benchmarkPct: number;
  scenarios: Scenario[];
}

export const HORIZON_YEARS = 20;
export const STOCKS = 10;

export const DEFAULT_INPUTS: SimInputs = {
  start: 10_000,
  monthly: 500,
  benchmarkPct: 8,
  scenarios: [
    { id: 'worst', name: 'Worst case', mix: { zero: 4, flat: 4, x5: 2, x20: 0, x100: 0 } },
    { id: 'mediocre', name: 'Mediocre case', mix: { zero: 2, flat: 3, x5: 3, x20: 2, x100: 0 } },
    { id: 'best', name: 'Best case', mix: { zero: 1, flat: 2, x5: 3, x20: 3, x100: 1 } },
  ],
};

export const mixTotal = (m: Mix) => OUTCOMES.reduce((s, o) => s + m[o.key], 0);

/** Value of $1 in a bucket after `t` years. */
function bucketMultiple(multiple: number, t: number): number {
  if (multiple === 0) return Math.max(0, 1 - t / 10);
  return Math.pow(multiple, t / HORIZON_YEARS);
}

/** Value of $1 spread equally across the 10 stocks, after `t` years. */
export function portfolioMultiple(mix: Mix, t: number): number {
  return OUTCOMES.reduce((s, o) => s + mix[o.key] * bucketMultiple(o.multiple, t), 0) / STOCKS;
}

export interface Path {
  /** Value at the end of each year, index 0 = today. */
  values: number[];
  contributed: number[];
}

export function simulatePath(growthAt: (t: number) => number, start: number, monthly: number): Path {
  const values = [start];
  const contributed = [start];
  let value = start;
  let paid = start;
  for (let m = 1; m <= HORIZON_YEARS * 12; m++) {
    const prev = growthAt((m - 1) / 12);
    const next = growthAt(m / 12);
    value = (prev > 0 ? value * (next / prev) : 0) + monthly;
    paid += monthly;
    if (m % 12 === 0) {
      values.push(value);
      contributed.push(paid);
    }
  }
  return { values, contributed };
}

export interface ScenarioResult {
  scenario: Scenario;
  path: Path;
  at10: number;
  at20: number;
  /** Yearly return of the stocks themselves over 20 years. */
  cagrPct: number;
}

export function runSimulation(inputs: SimInputs): { results: ScenarioResult[]; benchmark: Path } {
  const results = inputs.scenarios.map((scenario) => {
    const path = simulatePath((t) => portfolioMultiple(scenario.mix, t), inputs.start, inputs.monthly);
    const m20 = portfolioMultiple(scenario.mix, HORIZON_YEARS);
    return {
      scenario,
      path,
      at10: path.values[10]!,
      at20: path.values[20]!,
      cagrPct: (Math.pow(Math.max(m20, 0), 1 / HORIZON_YEARS) - 1) * 100,
    };
  });
  const r = inputs.benchmarkPct / 100;
  const benchmark = simulatePath((t) => Math.pow(1 + r, t), inputs.start, inputs.monthly);
  return { results, benchmark };
}

/** Change one bucket and keep the total at 10 by adjusting the "flat" bucket. */
export function adjustMix(mix: Mix, key: OutcomeKey, delta: number): Mix {
  if (key === 'flat') return mix;
  const next = { ...mix, [key]: Math.max(0, mix[key] + delta) };
  const others = mixTotal(next) - next.flat;
  if (others > STOCKS) return mix;
  next.flat = STOCKS - others;
  return next;
}
