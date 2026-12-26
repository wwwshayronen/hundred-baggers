import { METRIC_META, type Grade, type Metric, type MetricKey, type Report } from '@hb/shared';
import { BENCHMARKS } from './benchmark.ts';
import { formatValue, money, pct } from './format.ts';

/** Side-by-side comparison of two researched companies, in plain words. */

export type Side = 'a' | 'b';

export interface CompareCell {
  text: string;
  grade: Grade | null;
}

export interface CompareRow {
  key: MetricKey;
  label: string;
  a: CompareCell;
  b: CompareCell;
  /** Which side is clearly stronger on this number; null when even, too close to call, or a value is missing. */
  winner: Side | null;
  /** The grades differ, but only because the two numbers sit just either side of a line. */
  close: boolean;
  /** Strong against Weak: two grades apart. */
  wide: boolean;
  /** What the difference means in plain words (only when there is a winner). */
  meaning: string | null;
}

export interface Comparison {
  /** Numbers where one side is clearly stronger, widest gaps first. */
  apart: CompareRow[];
  /** Same grade on both, or too close to call. */
  even: CompareRow[];
  /** One side (or both) has no number, so there is nothing to compare. */
  missing: CompareRow[];
  /** How many of the numbers each side is stronger on, and how many are even. */
  tally: { a: number; b: number; even: number };
  /** Checklist items each side passes ("Yes"), out of its own checklist length. */
  checks: { a: { pass: number; total: number }; b: { pass: number; total: number } };
  fitWinner: Side | null;
  headline: string;
  /** Set when the numbers point one way and the 100× fit score the other, so the two don't seem to contradict. */
  twist: string | null;
}

const RANK: Record<Grade, number> = { good: 2, ok: 1, bad: 0 };
const KEY_ORDER = Object.keys(METRIC_META) as MetricKey[];

const metricMap = (r: Report) => new Map<MetricKey, Metric>(r.sections.flatMap((s) => s.metrics.map((m) => [m.key, m] as const)));

const cell = (m: Metric | undefined): CompareCell =>
  !m || m.value === null ? { text: '—', grade: null } : { text: formatValue(m.value, m.unit), grade: m.grade };

/**
 * Winners are decided by the rule-of-thumb grades (Strong / Okay / Weak), not by raw size:
 * "bigger" is not always better (company size, price), and the grade already encodes that.
 * `compareReports` then drops the ones that are too close to call.
 */
export function rowWinner(a: CompareCell, b: CompareCell): Side | null {
  if (!a.grade || !b.grade || a.grade === b.grade) return null;
  return RANK[a.grade] > RANK[b.grade] ? 'a' : 'b';
}

/** Two values this near each other, as a share of the number's usual range, are "too close to call". */
const CLOSE = 0.04;

/** True when both values sit almost together: 49.9% and 51% get different grades but aren't a real difference. */
export function tooClose(key: MetricKey, a: number, b: number): boolean {
  const s = BENCHMARKS[key].scale;
  if (!s) return false;
  const at = (v: number) => (s.log ? Math.log(Math.max(v, 1)) : v);
  return Math.abs(at(a) - at(b)) <= CLOSE * (at(s.max) - at(s.min));
}

export function compareReports(a: Report, b: Report): Comparison {
  const ma = metricMap(a);
  const mb = metricMap(b);
  const tally = { a: 0, b: 0, even: 0 };
  const apart: CompareRow[] = [];
  const even: CompareRow[] = [];
  const missing: CompareRow[] = [];

  for (const key of KEY_ORDER) {
    const x = ma.get(key);
    const y = mb.get(key);
    if (!x && !y) continue;
    const ca = cell(x);
    const cb = cell(y);
    const row: CompareRow = {
      key, label: x?.label ?? y?.label ?? METRIC_META[key].label, a: ca, b: cb, winner: null, close: false, wide: false, meaning: null,
    };
    if (!ca.grade || !cb.grade) { missing.push(row); continue; }
    const va = x!.value!;
    const vb = y!.value!;
    const better = rowWinner(ca, cb);
    row.close = better !== null && tooClose(key, va, vb);
    if (!better || row.close) { tally.even++; even.push(row); continue; }
    tally[better]++;
    row.winner = better;
    row.wide = Math.abs(RANK[ca.grade] - RANK[cb.grade]) === 2;
    row.meaning = better === 'a' ? whatItMeans(key, a.ticker, va, b.ticker, vb) : whatItMeans(key, b.ticker, vb, a.ticker, va);
    apart.push(row);
  }
  apart.sort((p, q) => Number(q.wide) - Number(p.wide)); // stable: otherwise the order of the report

  const passes = (r: Report) => ({ pass: r.checklist.filter((c) => c.status === 'pass').length, total: r.checklist.length });
  const diff = Math.round((a.fitScore - b.fitScore) * 10) / 10;
  const fitWinner: Side | null = diff > 0 ? 'a' : diff < 0 ? 'b' : null;

  const lead: Side | null = tally.a > tally.b ? 'a' : tally.b > tally.a ? 'b' : null;
  const twist = lead && fitWinner && lead !== fitWinner
    ? `${fitWinner === 'a' ? a.ticker : b.ticker} still has the higher 100× fit, which weighs more than numbers.`
    : null;

  return { apart, even, missing, tally, checks: { a: passes(a), b: passes(b) }, fitWinner, headline: headline(a, b, tally), twist };
}

export function headline(a: Pick<Report, 'ticker'>, b: Pick<Report, 'ticker'>, t: Comparison['tally']): string {
  const compared = t.a + t.b + t.even;
  if (compared === 0) return 'Not enough numbers to compare these two yet.';
  if (t.a + t.b === 0) return `No clear winner: even on all ${compared} numbers.`;
  if (t.a === t.b) return `Neck and neck: each looks stronger on ${t.a} of ${compared} numbers.`;
  const [lead, lag, nLead, nLag] = t.a > t.b ? [a.ticker, b.ticker, t.a, t.b] : [b.ticker, a.ticker, t.b, t.a];
  return `${lead} looks stronger on ${nLead} of ${compared} numbers, ${lag} on ${nLag}${t.even ? ` — ${t.even} even` : ''}.`;
}

/** Years for sales to double at a steady yearly growth rate, in the rough steps people talk in. */
function doubling(g: number): string {
  const years = Math.log(2) / Math.log(1 + g / 100);
  const n = years < 5 ? Math.max(0.5, Math.round(years * 2) / 2) : Math.round(years);
  return `about ${n} year${n === 1 ? '' : 's'}`;
}

const dollars = (v: number) => `$${Math.round(v)}`;

/** What a difference means for an owner: `win` is the stronger side's ticker and `w` its value; `lag` and `l` the other's. */
export function whatItMeans(key: MetricKey, win: string, w: number, lag: string, l: number): string {
  switch (key) {
    case 'revenueGrowth': {
      if (l < 0) return `${lag}’s sales have been shrinking, while ${win}’s ${w < 3 ? 'held steady' : 'grew'}.`;
      if (l < 3) return `${lag}’s sales are barely growing. At its pace, ${win}’s double in ${doubling(w)}.`;
      return `At this pace, ${win}’s sales double in ${doubling(w)}, ${lag}’s in ${doubling(l)}.`;
    }
    case 'freeCashFlow':
      return l <= 0
        ? `${lag} spends more cash than it brings in. ${win} has cash left after its bills.`
        : `Both have cash left after their bills. ${win}’s has grown over 10% a year; ${lag}’s hasn’t shown that pace.`;
    case 'roic':
      return l < 0
        ? `${lag} loses money on what’s invested in it. ${win} earns about ${dollars(w)} a year on every $100.`
        : `On every $100 invested in the business, ${win} earns about ${dollars(w)} a year, ${lag} ${dollars(l)}.`;
    case 'grossMargin':
      return l < 0
        ? `${lag} sells for less than it costs to make. ${win} keeps about ${dollars(w)} of every $100 of sales.`
        : `After making the product, ${win} keeps about ${dollars(w)} of every $100 of sales, ${lag} ${dollars(l)}.`;
    case 'netCash':
      return w >= 0
        ? `${win} could pay off all its debt today. ${lag} owes ${money(-l)} more than it has.`
        : `Both owe more than they have. ${win} could clear it with under 3 years of its spare cash; ${lag} couldn’t.`;
    case 'shareCount': {
      const other = w < -0.5 ? `${win} is buying shares back, so your slice grows.`
        : w < 0.5 ? `${win}’s share count barely changes.` : `${win} adds ${pct(w)}.`;
      return `${lag} adds about ${pct(l)} new shares a year, which shrinks your slice. ${other}`;
    }
    case 'insiderOwnership':
      return `${win}’s founders, managers and directors own ${pct(w, 0)} of it, so they win or lose with you. At ${lag} it’s ${pct(l, 0)}.`;
    case 'marketCap':
      return `Smaller has more room: 100× from here would make ${win} worth ${money(w * 100)}, and ${lag} ${money(l * 100)}.`;
    case 'priceToFcf':
      return `You pay about ${dollars(w)} for each $1 of spare cash ${win} makes a year, ${dollars(l)} for ${lag}’s.`;
    case 'peRatio':
      return `You pay about ${dollars(w)} for each $1 of profit ${win} makes a year, ${dollars(l)} for ${lag}’s.`;
  }
}
