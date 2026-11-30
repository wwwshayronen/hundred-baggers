import { METRIC_META, SECTION_TITLES, type Grade, type Metric, type MetricKey, type Report, type SectionId } from '@hb/shared';
import { formatValue } from './format.ts';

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
  /** Which side grades better on this number; null when even or a value is missing. */
  winner: Side | null;
}

export interface CompareGroup {
  id: SectionId;
  title: string;
  rows: CompareRow[];
}

export interface Comparison {
  groups: CompareGroup[];
  /** How many of the numbers each side grades better on, and how many are even. */
  tally: { a: number; b: number; even: number };
  /** Checklist items each side passes ("Yes"), out of its own checklist length. */
  checks: { a: { pass: number; total: number }; b: { pass: number; total: number } };
  fitWinner: Side | null;
  headline: string;
}

const RANK: Record<Grade, number> = { good: 2, ok: 1, bad: 0 };
const SECTION_ORDER = Object.keys(SECTION_TITLES) as SectionId[];
const KEY_ORDER = Object.keys(METRIC_META) as MetricKey[];

const metricMap = (r: Report) => new Map<MetricKey, Metric>(r.sections.flatMap((s) => s.metrics.map((m) => [m.key, m] as const)));

const cell = (m: Metric | undefined): CompareCell =>
  !m || m.value === null ? { text: '—', grade: null } : { text: formatValue(m.value, m.unit), grade: m.grade };

/**
 * Winners are decided by the rule-of-thumb grades (Strong / Okay / Weak), not by raw size:
 * "bigger" is not always better (company size, price), and the grade already encodes that.
 */
export function rowWinner(a: CompareCell, b: CompareCell): Side | null {
  if (!a.grade || !b.grade || a.grade === b.grade) return null;
  return RANK[a.grade] > RANK[b.grade] ? 'a' : 'b';
}

export function compareReports(a: Report, b: Report): Comparison {
  const ma = metricMap(a);
  const mb = metricMap(b);
  const tally = { a: 0, b: 0, even: 0 };

  const groups: CompareGroup[] = SECTION_ORDER.map((id) => {
    const rows = KEY_ORDER.filter((k) => METRIC_META[k].section === id && (ma.has(k) || mb.has(k))).map((key): CompareRow => {
      const ca = cell(ma.get(key));
      const cb = cell(mb.get(key));
      const winner = rowWinner(ca, cb);
      if (winner) tally[winner]++;
      else if (ca.grade && cb.grade) tally.even++;
      return { key, label: ma.get(key)?.label ?? mb.get(key)?.label ?? METRIC_META[key].label, a: ca, b: cb, winner };
    });
    return { id, title: SECTION_TITLES[id], rows };
  }).filter((g) => g.rows.length > 0);

  const passes = (r: Report) => ({ pass: r.checklist.filter((c) => c.status === 'pass').length, total: r.checklist.length });
  const diff = Math.round((a.fitScore - b.fitScore) * 10) / 10;
  const fitWinner: Side | null = diff > 0 ? 'a' : diff < 0 ? 'b' : null;

  return { groups, tally, checks: { a: passes(a), b: passes(b) }, fitWinner, headline: headline(a, b, tally) };
}

export function headline(a: Pick<Report, 'ticker'>, b: Pick<Report, 'ticker'>, t: Comparison['tally']): string {
  const compared = t.a + t.b + t.even;
  if (compared === 0) return 'Not enough numbers to compare these two yet.';
  if (t.a === t.b) return `Neck and neck: each looks stronger on ${t.a} of ${compared} numbers.`;
  const [lead, lag, nLead, nLag] = t.a > t.b ? [a.ticker, b.ticker, t.a, t.b] : [b.ticker, a.ticker, t.b, t.a];
  return `${lead} looks stronger on ${nLead} of ${compared} numbers, ${lag} on ${nLag}${t.even ? ` — ${t.even} even` : ''}.`;
}
