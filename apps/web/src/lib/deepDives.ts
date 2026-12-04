import type { Chapter, Report } from '@hb/shared';

/** The angles a deep dive can take — same list as research/GUIDE.md step 4. */
export const ANGLES = [
  { key: 'management', label: 'Management & insiders', match: /manage|insider|ceo|founder|board|leader|boss|who runs|pay(?:ed|s)?\b|compensation/i },
  { key: 'moat', label: 'Moat & competitors', match: /moat|compet|rival|copy|edge/i },
  { key: 'bear', label: 'The bear case', match: /bear|risk|could fail|short.?seller|what could go wrong|devil/i },
  { key: 'customers', label: 'Customers & unit economics', match: /customer|unit economics|churn|retention|clients|pricing power/i },
  { key: 'valuation', label: 'Valuation for 10× and 100×', match: /valuation|scenario|10×|100×|10x|100x|what it.?s worth|fair price/i },
  { key: 'news', label: 'Latest filings & news', match: /filing|news|results|quarter|earnings call|update|latest/i },
] as const;
export type AngleKey = (typeof ANGLES)[number]['key'];

/** Which angles the deep dives so far have looked at (from their titles). Day 1 is the original pick, not a dive. */
export function anglesCovered(chapters: Chapter[]): { covered: typeof ANGLES[number][]; open: typeof ANGLES[number][] } {
  const titles = chapters.filter((c) => c.day > 1).map((c) => c.title);
  const covered = ANGLES.filter((a) => titles.some((t) => a.match.test(t)));
  return { covered, open: ANGLES.filter((a) => !covered.includes(a)) };
}

export interface JourneyStep { day: number; date: string; title: string; change: number; scoreAfter: number }

const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number) => Math.min(10, Math.max(0, n));

/**
 * The fit score after each chapter. The report's fitScore is the score now (the server adds each dive's
 * scoreChange), so we walk back from it.
 */
export function scoreJourney(report: Pick<Report, 'fitScore' | 'chapters'>): JourneyStep[] {
  const steps: JourneyStep[] = [];
  let after = report.fitScore;
  for (let i = report.chapters.length - 1; i >= 0; i--) {
    const c = report.chapters[i]!;
    steps.unshift({ day: c.day, date: c.date, title: c.title, change: c.scoreChange, scoreAfter: round1(after) });
    after = clamp(after - c.scoreChange);
  }
  return steps;
}

/** Plain words for how one chapter moved the case. */
export function changeWords(change: number): { text: string; tone: 'good' | 'bad' | 'neutral' } {
  const n = Math.abs(change);
  if (n < 0.05) return { text: 'Score unchanged', tone: 'neutral' };
  const sign = change > 0 ? '+' : '−';
  const size = n >= 1 ? 'a lot ' : n < 0.3 ? 'a little ' : '';
  return change > 0
    ? { text: `${sign}${n.toFixed(1)} · case ${size}stronger`, tone: 'good' }
    : { text: `${sign}${n.toFixed(1)} · case ${size}weaker`, tone: 'bad' };
}

/** One-sentence summary of the whole journey, e.g. "Started at 7.8, now 8.2 after 2 deep dives — the case got stronger." */
export function journeySummary(report: Pick<Report, 'fitScore' | 'chapters'>): string {
  const steps = scoreJourney(report);
  const dives = steps.length - 1;
  if (dives < 1) return '';
  const start = steps[0]!.scoreAfter;
  const now = steps[steps.length - 1]!.scoreAfter;
  const diff = round1(now - start);
  const n = `${dives} deep dive${dives === 1 ? '' : 's'}`;
  const how = Math.abs(diff) < 0.05 ? 'the case is about where it started'
    : diff > 0 ? 'the case got stronger' : 'the case got weaker';
  return `Started at ${start.toFixed(1)}, now ${now.toFixed(1)} after ${n} — ${how}.`;
}

/** After a couple of dives, nudge toward a decision: research never removes all doubt. */
export const READY_AFTER_DIVES = 2;
export function readyToDecide(report: Pick<Report, 'chapters' | 'status'>): boolean {
  return report.chapters.length - 1 >= READY_AFTER_DIVES && (report.status === 'new' || report.status === 'researching');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-03" → "Dec 3". Anything else is kept as written. */
export function shortDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}` : iso;
}
