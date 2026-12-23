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
/** At most this many rows; the rest is summed up in one line. */
export const SINCE_MAX_ROWS = 5;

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

/** "earlier today", "yesterday", "on Thursday", "2 weeks ago" — when your last visit was, in the viewer's own days. */
export function whenText(start: Date, now = new Date()): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(start)) / DAY);
  if (days <= 0) return 'earlier today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `on ${WEEKDAYS[start.getDay()]}`;
  const weeks = Math.floor(days / 7);
  return weeks === 1 ? 'a week ago' : `${weeks} weeks ago`;
}

/** The strip's small line under the heading. */
export function sinceLine(s: { start: Date; capped: boolean }, now = new Date()): string {
  return s.capped ? `It’s been a while — here’s the last ${SINCE_MAX_DAYS} days.` : `You were last here ${whenText(s.start, now)}.`;
}

export interface SinceRow {
  key: string;
  icon: IconName;
  title: string;
  sub: string;
  to: Route;
  /** About something you asked for (your question, your tip) — shown with the accent. */
  yours?: boolean;
}

const tipName = (t: WeekInput['tips'][number]) => t.name ?? t.ticker ?? t.query;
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
      title: `Your question on ${s.ticker} was answered`, sub: 'Read the deep dive',
      to: { name: 'report', id: s.reportId, tab: 'dives' },
    });
  }
  for (const t of w.tips) {
    rows.push({
      key: `t-${t.key}`, icon: 'search', yours: true,
      title: `Claude looked into ${tipName(t)}`, sub: `Your tip · ${VERDICT_SHORT[t.verdict]}`,
      to: { name: 'tips', key: t.key },
    });
  }
  if (w.lookBacks > 0) {
    rows.push({
      key: 'lookback', icon: 'calendar',
      title: `${w.lookBacks} ${plural(w.lookBacks, 'call', 'calls')} ready to look back on`,
      sub: w.lookBacks === 1 ? 'Would you make the same call today?' : 'Would you make the same calls today?',
      to: { name: 'lookback' },
    });
  }
  if (dives.length) {
    const one = dives.length === 1;
    rows.push({
      key: 'dives', icon: 'layers',
      title: `${one ? 'A new deep dive' : 'New deep dives'} on ${names(dives.map((d) => d.ticker))}`,
      sub: one ? 'A stock you asked Claude to keep researching' : 'Stocks you asked Claude to keep researching',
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
      to: one ? { name: 'report', id: picks[0]!.id } : { name: 'history' },
    });
  }
  return rows;
}

/** The first rows to show, and how many wait behind "Show n more". */
export function visibleRows(rows: readonly SinceRow[], max = SINCE_MAX_ROWS): { shown: SinceRow[]; more: number } {
  if (rows.length <= max) return { shown: [...rows], more: 0 };
  return { shown: rows.slice(0, max - 1), more: rows.length - (max - 1) };
}
