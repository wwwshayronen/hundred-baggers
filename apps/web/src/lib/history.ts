import { fitBand as explainBand } from './fitExplain.ts';
import type { ReportStatus } from '@hb/shared';
import type { ReportSummary } from '../api/types.ts';

/**
 * Filters on the History screen. `new` = picked for you, but you haven't decided yet.
 * `more` = research that wasn't picked for you (from before you joined, or for other filters): nothing to decide.
 */
export type HistoryFilter = 'all' | 'more' | ReportStatus;
export type HistorySort = 'newest' | 'fit';

export const HISTORY_FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'Undecided' },
  { value: 'added', label: 'Bought' },
  { value: 'watchlist', label: 'Watchlist' },
  { value: 'researching', label: 'Researching' },
  { value: 'passed', label: 'Passed' },
  { value: 'more', label: 'More ideas' },
];

/** One plain line under the chips: what this list means and what to do with it. */
export const FILTER_HELP: Record<HistoryFilter, { help: string; empty: string }> = {
  all: {
    help: 'Every company Claude has researched, with what you decided.',
    empty: 'No research yet. Your first pick arrives at 9:00.',
  },
  new: {
    help: 'Researched, but you haven’t made a call. No rush — a good company is still good next week.',
    empty: 'You’ve made a call on every pick. Nice.',
  },
  added: {
    help: 'Stocks you added to your 10. Check their story every few months, not their daily price.',
    empty: 'Nothing bought yet. Add a pick you believe in from its report.',
  },
  watchlist: {
    help: 'Liked them, not buying yet. Worth a second look when a slot frees up or the price gets better.',
    empty: 'Your watchlist is empty. Tap “Watchlist” on a pick you like but aren’t ready to buy.',
  },
  researching: {
    help: 'Claude is digging deeper on these — a new chapter lands with each daily run. New picks are paused until you’ve decided on them.',
    empty: 'Nothing in deep research. Tap “Keep researching” on a pick to learn more before deciding.',
  },
  passed: {
    help: 'Companies you said no to. Passing is normal — most companies aren’t 100-baggers.',
    empty: 'You haven’t passed on anything yet.',
  },
  more: {
    help: 'Picked before you joined, or for other filters. No call needed: just worth a read.',
    empty: 'Nothing here. All the research so far was picked for you.',
  },
};

export type FitBand = { tone: 'good' | 'ok' | 'bad'; word: string };
/** The same bands the fit sheet explains (8+ rare, 7+ good, 5+ partial, under 5 weak), in two words. */
export function fitBand(score: number): FitBand {
  const b = explainBand(score);
  return { tone: b.tone, word: b.short };
}

/** A pick that waits on your call: made for you, not decided yet. */
export const needsYourCall = (r: Pick<ReportSummary, 'status' | 'yours'>): boolean => r.status === 'new' && r.yours !== false;

/** The one list (besides All) a company is in. Once you make a call on one of the "more ideas", it's yours. */
export const listOf = (r: Pick<ReportSummary, 'status' | 'yours'>): Exclude<HistoryFilter, 'all'> =>
  r.status === 'new' && !needsYourCall(r) ? 'more' : r.status;

export function countByFilter(list: ReportSummary[]): Record<HistoryFilter, number> {
  const out = { all: list.length, new: 0, added: 0, watchlist: 0, researching: 0, passed: 0, more: 0 } as Record<HistoryFilter, number>;
  for (const r of list) out[listOf(r)]++;
  return out;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/** Search ticker, company name and the one-line idea ("trucking", "ports"…). */
export function matchesQuery(r: ReportSummary, q: string): boolean {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = norm(`${r.ticker} ${r.name} ${r.oneLiner}`);
  return words.every((w) => hay.includes(w));
}

export function sortReports(list: ReportSummary[], sort: HistorySort): ReportSummary[] {
  const byDate = (a: ReportSummary, b: ReportSummary) => b.createdAt.localeCompare(a.createdAt);
  return [...list].sort(sort === 'fit' ? (a, b) => b.fitScore - a.fitScore || byDate(a, b) : byDate);
}

export function visibleReports(list: ReportSummary[], filter: HistoryFilter, q: string, sort: HistorySort): ReportSummary[] {
  return sortReports(list.filter((r) => (filter === 'all' || listOf(r) === filter) && matchesQuery(r, q)), sort);
}
