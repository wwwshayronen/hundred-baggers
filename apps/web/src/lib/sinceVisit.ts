import { LOOK_AFTER_DAYS, names, type WeekInput } from '@hb/shared';
import type { Route } from '../app/routes.ts';
import type { IconName } from '../ui/Icon.tsx';
import { VERDICT_SHORT } from './yourTips.ts';

/*
 * "Since your last visit" — the strip at the top of Today.
 *
 * The 9:00 note (daily or the Sunday summary) often opens Today. This strip is where that tap lands: what's new for
 * you since you last opened Today, most personal first — the same groups and order as the Sunday note
 * (`weekInput` from your previous visit instead of from a week ago): answers to your questions → tips Claude looked
 * into → calls ready to look back on → new deep dives → earlier picks. Never advice: it says what's new and where
 * to read it.
 */

const MIN = 6e4;
const DAY = 864e5;

/** Opening Today again within this long counts as the same visit, so the strip doesn't vanish on a quick return. */
export const SAME_VISIT_MIN = 30;
/** Never look back further than this ("In the last 30 days"). */
export const SINCE_MAX_DAYS = 30;
/** The strip sits above today's pick, so it stays short: this many rows, the rest named in one line. */
export const SINCE_ROWS = 2;

/** When you opened Today: `last` is this visit, `prev` the visit before it (the strip's starting point). */
export interface VisitMark { last: string; prev?: string }

const time = (s: string | undefined) => (s ? Date.parse(s) : NaN);

/** Read a stored mark defensively (old or broken values count as no visit yet). */
export function cleanMark(raw: unknown): VisitMark | null {
  if (!raw || typeof raw !== 'object') return null;
  const { last, prev } = raw as Record<string, unknown>;
  if (typeof last !== 'string' || !Number.isFinite(Date.parse(last))) return null;
  return typeof prev === 'string' && Number.isFinite(Date.parse(prev)) ? { last, prev } : { last };
}

/**
 * Opening Today. A new visit (more than 30 minutes after the last one) moves the last visit into `prev`; a quick
 * return only moves `last`, so the strip stays put while you tap through what's new and come back.
 */
export function recordVisit(mark: VisitMark | null, now = new Date()): VisitMark {
  const at = now.toISOString();
  if (!mark) return { last: at };
  if (now.getTime() - time(mark.last) >= SAME_VISIT_MIN * MIN) return { last: at, prev: mark.last };
  return { ...mark, last: at };
}

/** "Mark as seen": everything up to now has been seen, so the strip starts empty from here. */
export const markSeen = (now = new Date()): VisitMark => ({ last: now.toISOString(), prev: now.toISOString() });

/** Where the strip starts: your previous visit, at most 30 days back. Null on your first visit (nothing to compare). */
export function sinceStart(mark: VisitMark | null, now = new Date()): { start: Date; capped: boolean } | null {
  const prev = time(mark?.prev);
  if (!Number.isFinite(prev)) return null;
  const floor = now.getTime() - SINCE_MAX_DAYS * DAY;
  return prev < floor ? { start: new Date(floor), capped: true } : { start: new Date(prev), capped: false };
}

/** Calls that became ready for a look-back after `start` (ones already waiting then aren't news). */
export function newlyDue(due: readonly { at: string }[], start: Date): number {
  return due.filter((c) => time(c.at) + LOOK_AFTER_DAYS * DAY > start.getTime()).length;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "earlier today", "yesterday", "Thursday", "Dec 5" — when your last visit was, in the viewer's own days. */
export function whenText(start: Date, now = new Date()): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(start)) / DAY);
  if (days <= 0) return 'earlier today';
  if (days === 1) return 'yesterday';
  if (days < 7) return WEEKDAYS[start.getDay()]!;
  return start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** The strip's small line under the heading. */
export function sinceLine(s: { start: Date; capped: boolean }, count: number, now = new Date()): string {
  const what = `${count} ${plural(count, 'update', 'updates')}`;
  return s.capped ? `${what} in the last ${SINCE_MAX_DAYS} days` : `${what} since ${whenText(s.start, now)}`;
}

export interface SinceRow {
  key: string;
  icon: IconName;
  title: string;
  sub: string;
  /** What it is in a few words, for the line that names the rows not shown ("a look-back"). */
  short: string;
  to: Route;
  /** About something you asked for (your question, your tip) — shown with the accent. */
  yours?: boolean;
}

const tipName = (t: WeekInput['tips'][number]) => t.name ?? t.ticker ?? t.query;
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * The strip's rows, most personal first: each answered question and each tip answer gets its own row; look-backs,
 * other dives and earlier picks get one row each. Today's own pick, and the deep dives leading Today (`leadIds`),
 * are left out — they're right below.
 */
export function sinceRows(w: WeekInput, todayPickId?: string, leadIds: readonly string[] = []): SinceRow[] {
  const shown = (id: string) => leadIds.includes(id);
  const dives = w.dives.filter((d) => !shown(d.reportId));
  const rows: SinceRow[] = [];
  for (const s of w.answered.filter((a) => !shown(a.reportId))) {
    rows.push({
      key: `q-${s.reportId}`, icon: 'question', yours: true,
      title: `Your ${s.ticker} question, answered`, sub: 'Read the deep dive', short: `your ${s.ticker} answer`,
      to: { name: 'report', id: s.reportId, tab: 'dives' },
    });
  }
  for (const t of w.tips) {
    rows.push({
      key: `t-${t.key}`, icon: 'search', yours: true,
      title: `${tipName(t)}: ${lowerFirst(VERDICT_SHORT[t.verdict])}`, sub: 'Claude looked into your tip', short: `your ${tipName(t)} tip`,
      to: { name: 'tips', key: t.key },
    });
  }
  if (w.lookBacks > 0) {
    rows.push({
      key: 'lookback', icon: 'calendar',
      title: `${w.lookBacks} ${plural(w.lookBacks, 'call', 'calls')} ready to look back on`,
      sub: w.lookBacks === 1 ? 'Would you make the same call today?' : 'Would you make the same calls today?',
      short: w.lookBacks === 1 ? 'a look-back' : `${w.lookBacks} look-backs`,
      to: { name: 'lookback' },
    });
  }
  if (dives.length) {
    const one = dives.length === 1;
    rows.push({
      key: 'dives', icon: 'layers',
      title: `${one ? 'A new deep dive' : 'New deep dives'} on ${names(dives.map((d) => d.ticker))}`,
      sub: one ? 'A stock you asked Claude to keep researching' : 'Stocks you asked Claude to keep researching',
      short: one ? `a ${dives[0]!.ticker} deep dive` : `${dives.length} deep dives`,
      to: { name: 'report', id: dives[0]!.reportId, tab: 'dives' },
    });
  }
  const picks = w.picks.filter((p) => p.id !== todayPickId && !shown(p.id));
  if (picks.length) {
    const one = picks.length === 1;
    rows.push({
      key: 'picks', icon: 'sparkle',
      title: one ? `An earlier pick: ${picks[0]!.ticker}` : `${picks.length} earlier picks: ${names(picks.map((p) => p.ticker))}`,
      sub: one ? 'Research you haven’t seen on Today' : 'See them in History',
      short: one ? 'an earlier pick' : `${picks.length} earlier picks`,
      to: one ? { name: 'report', id: picks[0]!.id } : { name: 'history' },
    });
  }
  return rows;
}

/**
 * The rows to show and the ones to fold. A single leftover row is shown: the line naming it would take as much room.
 */
export function visibleRows(rows: readonly SinceRow[], max = SINCE_ROWS): { shown: SinceRow[]; folded: SinceRow[] } {
  if (rows.length <= max + 1) return { shown: [...rows], folded: [] };
  return { shown: rows.slice(0, max), folded: rows.slice(max) };
}

/** The line that opens the folded rows: "Also: a look-back, 3 earlier picks". Many are cut short, never hidden silently. */
export function foldedLine(folded: readonly SinceRow[]): string {
  const named = folded.length > 3 ? folded.slice(0, 2) : folded;
  const rest = folded.length - named.length;
  return `Also: ${named.map((r) => r.short).join(', ')}${rest ? ` and ${rest} more` : ''}`;
}
