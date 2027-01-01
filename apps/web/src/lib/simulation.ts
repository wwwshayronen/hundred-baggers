/**
 * Portfolio simulator for a 10-stock 100-bagger portfolio.
 *
 * Each scenario says how the 10 stocks end up after 20 years, in buckets:
 * wiped out (0×), flat (1×), solid (5×), big winner (20×), 100-bagger (100×).
 * Each bucket compounds smoothly toward its 20-year multiple; wiped-out
 * stocks fade to zero over their first 10 years. Every month's money is split
 * evenly across 10 stocks with the same odds as the first money: it can't know
 * which ones will win, so it never piles into the eventual winners.
 */
import { money } from './format.ts';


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
    { id: 'worst', name: 'Worst case', mix: { zero: 6, flat: 3, x5: 1, x20: 0, x100: 0 } },
    { id: 'mediocre', name: 'Mediocre case', mix: { zero: 3, flat: 4, x5: 2, x20: 1, x100: 0 } },
    { id: 'best', name: 'Best case', mix: { zero: 1, flat: 2, x5: 3, x20: 3, x100: 1 } },
  ],
};

/** The starting examples before Dec 2026: the "worst" one still made money and "mediocre" beat the index. */
const OLD_DEFAULT_MIXES: Record<ScenarioId, Mix> = {
  worst: { zero: 4, flat: 4, x5: 2, x20: 0, x100: 0 },
  mediocre: { zero: 2, flat: 3, x5: 3, x20: 2, x100: 0 },
  best: { zero: 1, flat: 2, x5: 3, x20: 3, x100: 1 },
};

const sameMix = (a: Mix, b: Mix) => OUTCOMES.every((o) => a[o.key] === b[o.key]);

/** Saved scenarios nobody changed from the old examples: worth offering the new ones (never swapped silently). */
export const hasOldDefaults = (scenarios: Scenario[]) => scenarios.every((s) => sameMix(s.mix, OLD_DEFAULT_MIXES[s.id]));
export const hasDefaultScenarios = (scenarios: Scenario[]) =>
  scenarios.every((s) => sameMix(s.mix, DEFAULT_INPUTS.scenarios.find((d) => d.id === s.id)!.mix));

export const mixTotal = (m: Mix) => OUTCOMES.reduce((s, o) => s + m[o.key], 0);

/** Value of $1 in a bucket after `t` years. */
export function bucketMultiple(multiple: number, t: number): number {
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

/** `growth(t)` is what $1 becomes after `t` years; each month's money grows from the day it went in. */
export function simulatePath(growth: (t: number) => number, start: number, monthly: number): Path {
  const values = [start];
  const contributed = [start];
  let added = 0; // what all monthly additions so far are worth: one more month of age each month
  for (let m = 1; m <= HORIZON_YEARS * 12; m++) {
    added += monthly * growth((m - 1) / 12);
    if (m % 12 === 0) {
      values.push(start * growth(m / 12) + added);
      contributed.push(start + monthly * m);
    }
  }
  return { values, contributed };
}

export interface ScenarioResult {
  scenario: Scenario;
  path: Path;
  at10: number;
  at20: number;
}

export function runSimulation(inputs: SimInputs): { results: ScenarioResult[]; benchmark: Path } {
  const results = inputs.scenarios.map((scenario) => {
    const path = simulatePath((t) => portfolioMultiple(scenario.mix, t), inputs.start, inputs.monthly);
    return {
      scenario,
      path,
      at10: path.values[10]!,
      at20: path.values[20]!,
    };
  });
  const r = inputs.benchmarkPct / 100;
  const benchmark = simulatePath((t) => Math.pow(1 + r, t), inputs.start, inputs.monthly);
  return { results, benchmark };
}

const ORDER: ScenarioId[] = ['worst', 'mediocre', 'best'];

/** True when worst ≤ mediocre ≤ best at 20 years. */
export function isOrdered(scenarios: Scenario[]): boolean {
  const m = ORDER.map((id) => portfolioMultiple(scenarios.find((s) => s.id === id)!.mix, HORIZON_YEARS));
  return m[0]! <= m[1]! && m[1]! <= m[2]!;
}

/** Re-labels mixes so the worst outcome is "worst" and the best is "best" (fixes old saved inputs). */
export function sortScenarios(inputs: SimInputs): SimInputs {
  const mixes = inputs.scenarios
    .map((s) => s.mix)
    .sort((a, b) => portfolioMultiple(a, HORIZON_YEARS) - portfolioMultiple(b, HORIZON_YEARS));
  return {
    ...inputs,
    scenarios: ORDER.map((id, i) => ({ ...inputs.scenarios.find((s) => s.id === id)!, mix: mixes[i]! })),
  };
}

/**
 * Applies a change only if the scenarios stay in order; otherwise returns
 * which neighbour blocks it so the UI can explain.
 */
export function tryUpdateScenario(scenarios: Scenario[], next: Scenario): { ok: true; scenarios: Scenario[] } | { ok: false; reason: string } {
  const updated = scenarios.map((s) => (s.id === next.id ? next : s));
  if (isOrdered(updated)) return { ok: true, scenarios: updated };
  const name = (id: ScenarioId) => scenarios.find((s) => s.id === id)!.name.toLowerCase();
  const i = ORDER.indexOf(next.id);
  const before = portfolioMultiple(scenarios.find((s) => s.id === next.id)!.mix, HORIZON_YEARS);
  const after = portfolioMultiple(next.mix, HORIZON_YEARS);
  const reason = after > before
    ? `The ${name(next.id)} can’t beat the ${name(ORDER[i + 1]!)} — improve that one first.`
    : `The ${name(next.id)} can’t be worse than the ${name(ORDER[i - 1]!)} — lower that one first.`;
  return { ok: false, reason };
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

/** "6 wiped out · 3 went nowhere · 1 at 5×": the reason behind a scenario's number. Lines break only between items. */
export function mixWords(mix: Mix): string {
  const words: Record<OutcomeKey, string> = { zero: 'wiped out', flat: 'went nowhere', x5: 'at 5×', x20: 'at 20×', x100: 'at 100×' };
  return OUTCOMES.filter((o) => mix[o.key] > 0).map((o) => `${mix[o.key]} ${words[o.key]}`.replace(/ /g, '\u00a0')).join(' · ');
}

export type VerdictKind = 'loss' | 'even' | 'behind' | 'level' | 'ahead';
export interface Verdict { kind: VerdictKind; tone: 'good' | 'ok' | 'bad'; text: string; /** The same in a few words, for a row next to the value. */ short: string }

/** Differences under 2% are "about the same": the model isn't precise enough to call them. */
const CLOSE = 0.02;

/** What a result means for a beginner: did you lose your own money, and would an index fund have done better? */
export function verdict(value: number, paidIn: number, index: number): Verdict | null {
  if (paidIn <= 0) return null;
  const better = index - value;
  const indexWins = better > index * CLOSE;
  const indexText = indexWins ? ` An index fund would have left you ${money(better)} better off.` : '';
  if (value < paidIn * (1 - CLOSE)) {
    return { kind: 'loss', tone: 'bad', short: `${money(paidIn - value)} less than you put in`, text: `You’d lose ${money(paidIn - value)} of the money you put in.${indexText}` };
  }
  if (value <= paidIn * (1 + CLOSE)) return { kind: 'even', tone: 'ok', short: 'About what you put in', text: `You’d only get back about what you put in.${indexText}` };
  if (indexWins) return { kind: 'behind', tone: 'ok', short: `${money(better)} behind the index fund`, text: `You’d make ${money(value - paidIn)}, but an index fund would have left you ${money(better)} better off.` };
  if (-better <= index * CLOSE) return { kind: 'level', tone: 'ok', short: 'Level with the index fund', text: 'You’d end up about level with an index fund, for a much bumpier ride.' };
  return { kind: 'ahead', tone: 'good', short: `${money(-better)} ahead of the index fund`, text: `You’d end up ${money(-better)} ahead of an index fund.` };
}

/** The same scenario if its 100-baggers had gone nowhere instead; null when it has none. */
export function withoutHundredBaggers(mix: Mix): Mix | null {
  return mix.x100 > 0 ? { ...mix, flat: mix.flat + mix.x100, x100: 0 } : null;
}

/** One line for all cases together: how often the simple alternative would have won. */
export function indexScore(verdicts: (Verdict | null)[], indexValue: number, results: number[]): string | null {
  if (verdicts.some((v) => !v)) return null;
  const wins = results.filter((v) => indexValue - v > indexValue * CLOSE).length;
  const n = results.length;
  if (wins === 0) return `The index fund doesn’t win any of these ${n} cases. Are they too hopeful?`;
  if (wins === n) return `You’d have been better off in the index fund in all ${n} cases.`;
  return `You’d have been better off in the index fund in ${wins} of these ${n} cases.`;
}

/** What's typed in the amount box as a number: empty or nonsense is 0, never negative, never past a billion. */
export function typedAmount(text: string): number {
  const n = Math.round(Number(text));
  return Number.isFinite(n) ? Math.min(1e9, Math.max(0, n)) : 0;
}
