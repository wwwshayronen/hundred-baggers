import { BUSINESS_KINDS, businessKind, type BusinessKind } from './businessKind.ts';
import { FIT_BANDS, fitBand as explainBand } from './fitExplain.ts';
import { listingFor } from './howToBuy.ts';
import type { ReportStatus } from '@hb/shared';
import type { ReportSummary } from '../api/types.ts';

/**
 * Filters on the History screen. `new` = picked for you, but you haven't decided yet.
 * `more` = research that wasn't picked for you (from before you joined, or for other filters): nothing to decide.
 */
export type HistoryFilter = 'all' | 'more' | ReportStatus;
export type HistorySort = 'newest' | 'fit' | 'kind';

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

/** Search ticker, company name, what it does ("trucking", "ports"…) and the country it's listed in. */
export function matchesQuery(r: ReportSummary, q: string): boolean {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = norm(`${r.ticker} ${r.name} ${r.oneLiner} ${r.facts?.sector ?? ''} ${r.facts?.exchange ? listingFor(r.facts.exchange).country ?? '' : ''}`);
  return words.every((w) => hay.includes(w));
}

export function sortReports(list: ReportSummary[], sort: HistorySort): ReportSummary[] {
  const byDate = (a: ReportSummary, b: ReportSummary) => b.createdAt.localeCompare(a.createdAt);
  return [...list].sort(sort === 'fit' ? (a, b) => b.fitScore - a.fitScore || byDate(a, b) : byDate);
}

export function visibleReports(list: ReportSummary[], filter: HistoryFilter, q: string, sort: HistorySort): ReportSummary[] {
  return sortReports(list.filter((r) => (filter === 'all' || listOf(r) === filter) && matchesQuery(r, q)), sort);
}

/* ---------- a long list you can find your way in ---------- */

/** Up to this many, every company gets its full row: there's nothing to get lost in. */
export const FEW = 6;
/** How many of the companies you chose show before "Show all". */
export const CHOSEN_SHOWN = 3;

export interface HistorySection {
  id: string;
  /** Missing: the list needs no heading. */
  title?: string;
  /** Small print next to the title ("5.0 to 6.9"). */
  note?: string;
  rows: ReportSummary[];
  /** `full`: what they do, your reason, your file. `short`: name, what they do in a few words, score. */
  style: 'full' | 'short';
  /** Starts closed, with only its heading in view. */
  folded?: boolean;
  /** Show only this many until asked for the rest. */
  cap?: number;
}

/** You bought it, watch it or asked for more research (also when you've sold it since): the ones you come back for. */
const chosen = (r: ReportSummary) => r.status === 'added' || r.status === 'watchlist' || r.status === 'researching';
const CHOSEN_RANK = (r: ReportSummary) => (r.status === 'researching' ? 0 : r.status === 'added' ? 1 : r.sold ? 3 : 2);

const monthOf = (d: Date) => d.getFullYear() * 12 + d.getMonth();

/** Newest-first rows under the headings you'd remember them by: the last 7 days, then by month. */
function byTime(rows: ReportSummary[], now: Date): HistorySection[] {
  const out: HistorySection[] = [];
  for (const r of rows) {
    const d = new Date(r.createdAt);
    const recent = now.getTime() - d.getTime() < 7 * 864e5;
    const id = recent ? 'recent' : `m${monthOf(d)}`;
    let s = out.find((x) => x.id === id);
    if (!s) {
      const month = d.toLocaleDateString('en-US', { month: 'long', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
      s = { id, title: recent ? 'The last 7 days' : monthOf(d) === monthOf(now) ? `Earlier in ${month}` : month, rows: [], style: 'short' };
      out.push(s);
    }
    s.rows.push(r);
  }
  return out;
}

function byBand(rows: ReportSummary[]): HistorySection[] {
  return FIT_BANDS.map((b, i): HistorySection => {
    const above = FIT_BANDS[i - 1];
    const note = !above ? `${b.min} or more` : b.min ? `${b.min.toFixed(1)} to ${(above.min - 0.1).toFixed(1)}` : `under ${above.min}`;
    return { id: `b${b.min}`, title: b.short, note, style: 'short', rows: rows.filter((r) => explainBand(r.fitScore) === b) };
  }).filter((s) => s.rows.length);
}

function byKind(rows: ReportSummary[], folded: boolean): HistorySection[] {
  const groups = new Map<BusinessKind, ReportSummary[]>();
  for (const r of rows) {
    const k = businessKind(r.facts?.sector);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  // Biggest group first; "Everything else" always last.
  return BUSINESS_KINDS.filter((k) => groups.has(k.id))
    .map((k): HistorySection => ({ id: k.id, title: k.label, rows: groups.get(k.id)!, style: 'short', folded }))
    .sort((a, b) => Number(a.id === 'other') - Number(b.id === 'other') || b.rows.length - a.rows.length);
}

/**
 * The (already filtered and sorted) list in parts. Twenty-seven alike rows of five lines each were impossible to scan:
 * now the ones you chose keep their full row, and the rest is short, under headings that say where you are.
 */
export function arrange(rows: ReportSummary[], view: { filter: HistoryFilter; sort: HistorySort; searching: boolean }, now = new Date()): HistorySection[] {
  if (!rows.length) return [];
  const few = rows.length <= FEW;
  if (view.sort === 'kind') return byKind(rows, !few && !view.searching);
  const yourCalls = view.filter !== 'all' && view.filter !== 'new' && view.filter !== 'more';
  if (few || yourCalls) return [{ id: 'all', rows, style: 'full' }];
  if (view.searching) return [{ id: 'all', rows, style: 'short' }];
  if (view.sort === 'fit') return byBand(rows);
  const mine = view.filter === 'all' ? rows.filter(chosen) : [];
  const rest = rows.filter((r) => !mine.includes(r));
  const top: HistorySection[] = mine.length ? [{
    id: 'chosen', title: 'The ones you chose', style: 'full',
    rows: mine.sort((a, b) => CHOSEN_RANK(a) - CHOSEN_RANK(b) || (b.decidedAt ?? b.createdAt).localeCompare(a.decidedAt ?? a.createdAt)),
    // Never a button for just one more.
    cap: mine.length > CHOSEN_SHOWN + 1 ? CHOSEN_SHOWN : undefined,
  }] : [];
  return [...top, ...byTime(rest, now)];
}

/** What a short row says a company does: the research's own few words, else its one-line idea. */
export const shortWhat = (r: ReportSummary): string => r.facts?.sector || r.oneLiner;

/** The name without its legal ending ("plc", ", Inc.") or brackets, for rows where every letter counts. */
export function shortName(name: string): string {
  const s = name.replace(/\s*\([^)]*\)/g, '').replace(/(,?\s+(plc|inc\.?|corp\.?|corporation|ltd\.?|limited|s\.a\.|se|ag))+$/i, '');
  return s.trim() || name;
}
