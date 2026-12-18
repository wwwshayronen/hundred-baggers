import { fitBand as explainBand } from './fitExplain.ts';
import type { ReportStatus } from '@hb/shared';
import type { ReportSummary } from '../api/types.ts';

/** Filters on the History screen. `new` = researched, but you haven't decided yet. */
export type HistoryFilter = 'all' | ReportStatus;
export type HistorySort = 'newest' | 'fit';

export const HISTORY_FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'Undecided' },
  { value: 'added', label: 'Bought' },
  { value: 'watchlist', label: 'Watchlist' },
  { value: 'researching', label: 'Researching' },
  { value: 'passed', label: 'Passed' },
];

/** One plain line under the chips: what this list means and what to do with it. */
export const FILTER_HELP: Record<HistoryFilter, { help: string; empty: string }> = {
  all: {
    help: 'Every company Claude has researched for you, with what you decided.',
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
    help: 'Claude is digging deeper on these — a new chapter lands with each daily run.',
    empty: 'Nothing in deep research. Tap “Keep researching” on a pick to learn more before deciding.',
  },
  passed: {
    help: 'Companies you said no to. Passing is normal — most companies aren’t 100-baggers.',
    empty: 'You haven’t passed on anything yet.',
  },
};

export type FitBand = { tone: 'good' | 'ok' | 'bad'; word: string };
/** The same bands the fit sheet explains (8+ rare, 7+ good, 5+ partial, under 5 weak), in two words. */
export function fitBand(score: number): FitBand {
  const b = explainBand(score);
  return { tone: b.tone, word: b.short };
}

export function countByFilter(list: ReportSummary[]): Record<HistoryFilter, number> {
  const out = { all: list.length, new: 0, added: 0, watchlist: 0, researching: 0, passed: 0 } as Record<HistoryFilter, number>;
  for (const r of list) out[r.status]++;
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
  return sortReports(list.filter((r) => (filter === 'all' || r.status === filter) && matchesQuery(r, q)), sort);
}

/** Undecided picks from before today — today's pick already has its own screen. */
export function waitingOnYou(list: ReportSummary[], now = new Date()): number {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return list.filter((r) => r.status === 'new' && new Date(r.createdAt).getTime() < startOfToday).length;
}
