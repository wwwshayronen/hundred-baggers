import type { ReportStatus } from '@hb/shared';
import type { ReportSummary } from '../api/types.ts';
import { tickerList } from './digPause.ts';
import { needsYourCall, sortReports } from './history.ts';

/**
 * "Picks waiting on your call" — earlier picks you never decided on, a few at a time: the case, the risk, then
 * any of the four calls, or leave it. Pure logic; the screen is features/undecided.
 */

/** A pile of twenty is a chore; five is a coffee break. */
export const WALK_SIZE = 5;

/** What happened to a pick in this round. `later` = you left it undecided. */
export type WalkOutcome = Exclude<ReportStatus, 'new'> | 'later';
export interface WalkEntry { id: string; ticker: string; name: string; outcome: WalkOutcome }
/** A round in progress: fixed when it starts, so a saved call never reshuffles what's left. */
export interface Walk { ids: string[]; done: WalkEntry[] }

/** Your undecided picks from before today (today's pick has its own screen), best fit first. */
export function waitingPicks(list: ReportSummary[], now = new Date()): ReportSummary[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return sortReports(list.filter((r) => needsYourCall(r) && new Date(r.createdAt).getTime() < startOfToday), 'fit');
}

/** The next round. Picks you left for later wait until everything else has had its turn. */
export function startWalk(list: ReportSummary[], later: ReadonlySet<string> = new Set(), now = new Date()): Walk {
  const waiting = waitingPicks(list, now);
  const fresh = waiting.filter((r) => !later.has(r.id));
  return { ids: (fresh.length ? fresh : waiting).slice(0, WALK_SIZE).map((r) => r.id), done: [] };
}

export const currentId = (w: Walk): string | undefined => w.ids[w.done.length];

export function withOutcome(w: Walk, r: Pick<ReportSummary, 'id' | 'ticker' | 'name'>, outcome: WalkOutcome): Walk {
  return currentId(w) === r.id ? { ...w, done: [...w.done, { id: r.id, ticker: r.ticker, name: r.name, outcome }] } : w;
}

/**
 * Coming back from the full report (or another device): a pick you decided there counts, and the round moves on.
 * Picks that no longer exist (another account) drop out.
 */
export function catchUp(w: Walk, list: ReportSummary[]): Walk {
  const byId = new Map(list.map((r) => [r.id, r]));
  let next: Walk = { ids: w.ids.filter((id) => byId.has(id)), done: w.done.filter((d) => byId.has(d.id)) };
  for (let id = currentId(next); id; id = currentId(next)) {
    const r = byId.get(id)!;
    if (r.status === 'new') break;
    next = withOutcome(next, r, r.status);
  }
  return next;
}

export const OUTCOME_LABEL: Record<WalkOutcome, string> = {
  added: 'Bought', watchlist: 'Watchlist', passed: 'Passed', researching: 'Researching', later: 'Left for later',
};

/** The last page: what you did, and what's still waiting (nothing is ever lost by leaving it). */
export function walkSummary(done: WalkEntry[], waiting: number): { title: string; body: string } {
  const made = done.filter((d) => d.outcome !== 'later').length;
  const calls = `${made} ${made === 1 ? 'call' : 'calls'} made`;
  const digs = done.filter((d) => d.outcome === 'researching').map((d) => d.ticker);
  // Asking for deep dives has a cost that outlasts the round, so the round ends by saying it.
  const dig = digs.length ? ` Claude digs into ${tickerList(digs)}, and new picks stay paused until you decide on ${digs.length === 1 ? 'it' : digs.length === 2 ? 'both' : 'all of them'}.` : '';
  if (!waiting) return { title: 'You’re all caught up', body: `You’ve made a call on every earlier pick. You can change your mind on any of them.${dig}` };
  const rest = `${waiting} ${waiting === 1 ? 'pick is' : 'picks are'} still waiting. There’s no deadline: ${waiting === 1 ? 'it stays' : 'they stay'} in History under Undecided.${dig}`;
  return { title: made ? calls : 'Left for later', body: rest };
}

/** "about 2 min": roughly 20 seconds a pick, for the round you're about to start. */
export function walkMinutes(waiting: number): string {
  return `about ${Math.max(1, Math.round((Math.min(waiting, WALK_SIZE) * 20) / 60))} min`;
}
