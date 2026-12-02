import type { Grade, Report, SectionId, SeriesPoint } from '@hb/shared';
import { gradeLabel } from './format.ts';

/** The five report questions, in plain short words for a quick scan. */
export const SHORT_QUESTION: Record<SectionId, string> = {
  growth: 'Growing',
  profitability: 'Makes real money',
  safety: 'Can survive bad times',
  price: 'Fair price',
  owners: 'Bosses own a real stake',
};

const ORDER: SectionId[] = ['growth', 'profitability', 'safety', 'price', 'owners'];

export interface QuickRow { id: SectionId; label: string; grade: Grade; gradeText: string }

export function quickRead(report: Report): QuickRow[] {
  return ORDER.flatMap((id) => {
    const s = report.sections.find((x) => x.id === id);
    return s ? [{ id, label: SHORT_QUESTION[id], grade: s.grade, gradeText: gradeLabel[s.grade] }] : [];
  });
}

/** One honest sentence over the five answers: how many are strong, and where it's weaker. */
export function quickReadHeadline(rows: QuickRow[]): string {
  if (!rows.length) return '';
  const strong = rows.filter((r) => r.grade === 'good').length;
  const weak = rows.filter((r) => r.grade === 'bad').map((r) => r.label.toLowerCase());
  const okay = rows.filter((r) => r.grade === 'ok').map((r) => r.label.toLowerCase());
  const head = strong === rows.length ? `Strong on all ${rows.length} questions` : `Strong on ${strong} of ${rows.length}`;
  if (weak.length) return `${head} — weak spot: ${list(weak)}.`;
  if (okay.length) return `${head} — only okay on ${list(okay)}.`;
  return `${head}. Still read why it could fail.`;
}

function list(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Jan 2021" from "2021-01", "2021" from "2021"; falls back to the raw label. */
export function periodLabel(label: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(label);
  if (m) return `${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1]}`.trim();
  return label;
}

/** Caption for the little price line on Today, so beginners know what it is. */
export function priceCaption(points: SeriesPoint[]): { since: string; changePct: number; text: string } | null {
  if (points.length < 2) return null;
  const first = points[0]!.value, last = points[points.length - 1]!.value;
  if (!(first > 0) || !Number.isFinite(last)) return null;
  const changePct = Math.round((last / first - 1) * 100);
  const since = periodLabel(points[0]!.label);
  return { since, changePct, text: `Share price since ${since}: ${changePct >= 0 ? '+' : '−'}${Math.abs(changePct)}%` };
}

/** The research's first "why it could fail" point — shown next to the upbeat one-liner. */
export function biggestRisk(report: Report): string | null {
  const r = report.bear.find((x) => x.trim());
  return r ? r.trim() : null;
}
