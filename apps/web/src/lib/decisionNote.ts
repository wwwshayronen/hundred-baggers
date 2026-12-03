import type { ReportStatus } from '@hb/shared';

/**
 * "Why am I watching / passing?" — a one-line note kept with your call on a stock,
 * so a later look (History, the report) shows what you thought at the time.
 */

export type SoftCall = 'watchlist' | 'pass';

/** One-tap reasons a beginner would actually have. */
export const CALL_REASONS: Record<SoftCall, string[]> = {
  watchlist: [
    'Good business, but the price feels high',
    'I want to see the next results first',
    'I need to understand it better',
    'No free slot right now',
  ],
  pass: [
    'I don’t really understand what it does',
    'Too risky for me',
    'The numbers aren’t strong enough',
    'I don’t believe the story',
    'Too expensive for what it is',
  ],
};

export const MAX_NOTE = 300;

/** Tapping a reason adds it as its own sentence; tapping it again takes it out. */
export function toggleReason(note: string, reason: string): string {
  const parts = splitReasons(note);
  const has = parts.some((p) => p.toLowerCase() === reason.toLowerCase());
  const next = has ? parts.filter((p) => p.toLowerCase() !== reason.toLowerCase()) : [...parts, reason];
  return next.length ? `${next.join('. ')}.` : '';
}

export function hasReason(note: string, reason: string): boolean {
  return splitReasons(note).some((p) => p.toLowerCase() === reason.toLowerCase());
}

function splitReasons(note: string): string[] {
  return note.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim().replace(/[.!?]+$/, '').trim()).filter(Boolean);
}

/** What gets stored: trimmed, single-spaced, capped. */
export function cleanNote(note: string): string {
  return note.replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE);
}

const SINCE: Partial<Record<ReportStatus, string>> = {
  watchlist: 'On your watchlist',
  passed: 'You passed',
  added: 'In your 10',
};

/** "On your watchlist since Dec 1" / "You passed today". */
export function decidedLine(status: ReportStatus, at?: string, now = Date.now()): string {
  const base = SINCE[status] ?? '';
  if (!base || !at) return base;
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return base;
  const days = Math.floor((now - d.getTime()) / 864e5);
  if (days < 1) return `${base} today`;
  if (days === 1) return `${base} yesterday`;
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${base} ${status === 'passed' ? 'on' : 'since'} ${date}`;
}

/** What you can still do after a soft call — changing your mind is always allowed. */
export function changeOptions(status: ReportStatus): ('add' | 'watchlist' | 'pass')[] {
  if (status === 'watchlist') return ['add', 'pass'];
  if (status === 'passed') return ['add', 'watchlist'];
  return [];
}

/** The plain-words effect of each soft call, shown before you confirm. */
export const CALL_EFFECT: Record<SoftCall, string> = {
  watchlist: 'It stays in History under Watchlist. Tomorrow Claude brings you a new pick.',
  pass: 'Claude finds a new one tomorrow. Passing is a good call when you don’t understand or believe it.',
};
