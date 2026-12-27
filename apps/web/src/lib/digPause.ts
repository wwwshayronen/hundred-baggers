import type { Report } from '@hb/shared';
import type { SoftCall } from './decisionNote.ts';
import { shortDate } from './deepDives.ts';

/*
 * "Keep researching" lasts until you decide: while Claude digs into any stock for you, there are no new picks
 * (the server skips your pick — `apps/server/src/research/ingest.ts`). Everything the app says about that pause
 * is worded here, so the sheet, your call, the toasts and Today can't contradict each other.
 *
 * `others`: tickers of the *other* stocks you're still researching. Undefined = not known (loading, or offline),
 * and then nothing is promised about when picks come back.
 */
export type Others = readonly string[] | undefined;

/** "NWND", "NWND and TIDE", "NWND, TIDE and 2 more". */
export function tickerList(t: readonly string[]): string {
  if (t.length < 3) return t.join(' and ');
  return `${t[0]}, ${t[1]} and ${t.length - 2} more`;
}

/** What keeps going, and every way to end it. Said before you ask (in the sheet) and while it runs (at your call). */
export function pauseTerms(ticker: string, others: Others): string {
  const dig = `Claude digs into ${ticker} every day until you add it to your 10, put it on your watchlist or pass.`;
  return others?.length ? `${dig} You’re also researching ${tickerList(others)}, so new picks come back once you’ve decided on ${others.length === 1 ? 'both' : 'all of them'}.` : dig;
}

/** After a watchlist / pass call: are new picks coming back? Null when we can't tell. */
export function picksAfterCall(others: Others): string | null {
  if (!others) return null;
  return others.length ? `New picks stay paused while Claude digs into ${tickerList(others)}.` : 'Claude brings you a new pick with the next research.';
}

/** The effect of a soft call, shown before you confirm it. */
export function callEffect(call: SoftCall, others: Others): string {
  const what = call === 'watchlist'
    ? 'It stays in History under Watchlist.'
    : 'Passing is a good call when you don’t understand or believe it.';
  return [what, picksAfterCall(others)].filter(Boolean).join(' ');
}

export function callToast(call: SoftCall, others: Others): string {
  const done = call === 'watchlist' ? 'Saved to watchlist' : 'Passed';
  if (others?.length) return `${done} — new picks stay paused for ${tickerList(others)}`;
  return call === 'pass' && others ? `${done} — Claude finds a new one next` : done;
}

const DAY = 864e5;
/** Research comes once a day: after two days with nothing, at least one deep dive didn't come. */
const LATE_AFTER = 2 * DAY;

/**
 * You're keeping new picks paused for a deep dive that isn't coming: since when (ISO), or null while it's on time.
 * Counted from your question or the last dive, whichever is later. Without a date nothing is claimed.
 */
export function lateSince(r: Pick<Report, 'status' | 'decidedAt' | 'chapters'>, now: Date = new Date()): string | null {
  if (r.status !== 'researching' || !r.decidedAt) return null;
  const dives = r.chapters.filter((c) => c.day > 1).map((c) => c.addedAt ?? c.date);
  const since = [r.decidedAt, ...dives].reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));
  return now.getTime() - Date.parse(since) >= LATE_AFTER ? since : null;
}

/** Said at your call and on the Deep dives tab once a dive is late: what's going on, and that waiting is optional. */
export function lateTerms(since: string, others: Others): string {
  const how = others?.length ? `New picks stay paused until you decide on this and ${tickerList(others)}.` : 'New picks stay paused until you decide.';
  return `Nothing new since ${shortDate(since)}. ${how} You can keep waiting, or make your call on what the research already says.`;
}
