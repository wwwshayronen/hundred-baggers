import type { StoryCheck } from '@hb/shared';
import type { PortfolioItem } from '../api/types.ts';
import { isDue, pastCalls, type LookBackLog, type LookVerdict } from './lookBack.ts';
import { checkTiming, verdict } from './storyCheck.ts';

/**
 * The check-up of your 10 as one visit: stock by stock, everything that stock needs in one go (your reason, is the
 * story still true, would you buy it again), instead of one errand per kind of question. Pure; CheckupScreen renders it.
 */
export type Need = 'reason' | 'story' | 'look';

export interface VisitStock {
  slot: number;
  /** With the slot, says it's still the same stock (it may have been sold or swapped meanwhile). */
  reportId: string;
  ticker: string;
  name: string;
  needs: Need[];
  /** Your lowest 100× fit, when it's genuinely weak: said once, on this stock. */
  weak?: number;
}

/** Below this, the lowest fit in your 10 is worth pointing out. */
export const WEAK_FIT = 5;

export function weakestFit<T extends { fitScore: number | null }>(holdings: readonly T[]): (T & { fitScore: number }) | null {
  let low: (T & { fitScore: number }) | null = null;
  for (const h of holdings) if (h.fitScore !== null && (!low || h.fitScore < low.fitScore)) low = h as T & { fitScore: number };
  return low && low.fitScore < WEAK_FIT ? low : null;
}

/** Every stock that needs something, each named once: due story checks first, then the weakest fit, then by slot. */
export function checkVisit(holdings: readonly PortfolioItem[], log: LookBackLog, now = new Date()): VisitStock[] {
  const lookDue = new Set(pastCalls([], holdings).filter((c) => isDue(c, log, now)).map((c) => c.slot));
  const weak = weakestFit(holdings);
  const rank = (s: VisitStock) => (s.needs.includes('story') ? 0 : s.weak !== undefined ? 1 : 2);
  return holdings.map((h): VisitStock => {
    const needs: Need[] = [];
    if (!h.note.trim()) needs.push('reason');
    if (checkTiming(h, now.getTime()).due) needs.push('story');
    if (lookDue.has(h.slot)) needs.push('look');
    return { slot: h.slot, reportId: h.reportId, ticker: h.ticker, name: h.name, needs, ...(weak?.slot === h.slot ? { weak: weak.fitScore } : {}) };
  }).filter((s) => s.needs.length > 0).sort((a, b) => rank(a) - rank(b) || a.slot - b.slot);
}

/** Start with this stock, then the rest in order (you tapped it in the list). */
export function startAt(stocks: readonly VisitStock[], slot: number): VisitStock[] {
  const i = stocks.findIndex((s) => s.slot === slot);
  return i > 0 ? [stocks[i]!, ...stocks.slice(0, i), ...stocks.slice(i + 1)] : [...stocks];
}

const NEED_TEXT: Record<Need, string> = { reason: 'your reason', story: 'its story', look: 'buy it again?' };
const NEED_MIN: Record<Need, number> = { reason: 1, story: 2, look: 1 };

const cap = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;
const list = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] ?? '');

/** "Its story · buy it again?": what a stock needs, in a line. */
export const needsLine = (s: Pick<VisitStock, 'needs'>) => cap(s.needs.map((n) => NEED_TEXT[n]).join(' · '));
export const minutes = (s: Pick<VisitStock, 'needs'>) => s.needs.reduce((n, x) => n + NEED_MIN[x], 0);

/** The one to-do on My 10. */
export function visitRow(stocks: readonly VisitStock[]): { title: string; body: string; action: string; meta: string } | null {
  const first = stocks[0];
  if (!first) return null;
  const names = stocks.length > 4
    ? `${stocks.slice(0, 3).map((s) => s.ticker).join(', ')} and ${stocks.length - 3} more`
    : list(stocks.map((s) => s.ticker));
  const any = (n: Need) => stocks.some((s) => s.needs.includes(n));
  const asks = [
    any('reason') && 'write down why you own it', any('story') && 'see if its story is still true', any('look') && 'say if you’d buy it again',
  ].filter((x): x is string => !!x);
  const mins = stocks.map(minutes);
  const [lo, hi] = [Math.min(...mins), Math.max(...mins)];
  return {
    title: stocks.length === 1 ? `${first.ticker} is ready for a check-up` : `${stocks.length} stocks are ready for a check-up`,
    body: stocks.length === 1 ? `${cap(list(asks))}.` : `${names}, one at a time: ${list(asks)}.`,
    action: stocks.length === 1 ? `Check up on ${first.ticker}` : `Start with ${first.ticker}`,
    meta: `${lo === hi ? `About ${lo} min` : `${lo}–${hi} min`}${stocks.length > 1 ? ' a stock · stop whenever you like' : ''}`,
  };
}

/** What you answered for one stock. Anything left out is still waiting. */
export interface StockResult {
  slot: number;
  ticker: string;
  needs: Need[];
  reason?: true;
  story?: Pick<StoryCheck, 'keep' | 'rethink'>;
  look?: LookVerdict;
}

const isDone = (r: StockResult, n: Need) => (n === 'reason' ? !!r.reason : n === 'story' ? !!r.story : !!r.look);
export const leftOver = (r: StockResult): Need[] => r.needs.filter((n) => !isDone(r, n));

export type ResultTone = 'good' | 'ok' | 'bad' | 'none';

/** One stock's line at the end: what you found, then what still waits. */
export function resultLine(r: StockResult): { tone: ResultTone; text: string } {
  const v = r.story ? verdict(r.story) : null;
  const left = leftOver(r);
  const parts = [
    r.reason ? 'reason written' : '',
    v ? { good: 'story still holds', ok: 'story mostly holds', bad: 'part of the story broke' }[v.tone] : '',
    r.look ? { same: 'you’d buy it again', different: 'you see it differently now', unsure: 'not sure you’d buy it again' }[r.look] : '',
    left.length ? `still to do: ${left.map((n) => NEED_TEXT[n]).join(', ')}` : '',
  ].filter(Boolean);
  const tone: ResultTone = left.length === r.needs.length ? 'none'
    : v?.tone === 'bad' ? 'bad'
    : left.length || v?.tone === 'ok' || (r.look && r.look !== 'same') ? 'ok' : 'good';
  return { tone, text: cap(parts.join(' · ')) };
}

export function visitSummary(results: readonly StockResult[]): { title: string; body: string } {
  const touched = results.filter((r) => leftOver(r).length < r.needs.length);
  const waiting = results.filter((r) => leftOver(r).length > 0);
  if (!touched.length) return { title: 'Nothing answered this time', body: 'That’s fine. Your stocks wait on My 10 for whenever you have a few minutes.' };
  const doubts = touched.filter((r) => resultLine(r).tone === 'bad' || r.look === 'different');
  const title = touched.length === 1 ? `You checked up on ${touched[0]!.ticker}` : `You checked up on ${touched.length} stocks`;
  const body = [
    doubts.length
      ? `Give ${list(doubts.map((r) => r.ticker))} some thought. A doubt isn’t a reason to sell today: re-read why you bought first.`
      : 'Nothing here asks you to do anything. Leaving good companies alone is most of the work.',
    waiting.length ? `${waiting.length > 2 ? `${waiting.length} stocks` : list(waiting.map((r) => r.ticker))} still ${waiting.length === 1 ? 'has' : 'have'} something open, saved for next time.` : '',
  ].filter(Boolean).join(' ');
  return { title, body };
}

/** Typed but not saved yet: kept on this device, because looking things up takes you out of the app. */
export interface VisitDraft { reportId: string; addedAt: string; at: string; note: string; look: LookVerdict | null; lesson: string }
const DRAFT_DAYS = 30;

export function readVisitDraft(raw: unknown, h: Pick<PortfolioItem, 'reportId' | 'addedAt'>, now = Date.now()): Pick<VisitDraft, 'note' | 'look' | 'lesson'> | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<VisitDraft>;
  if (d.reportId !== h.reportId || d.addedAt !== h.addedAt) return null;
  if (typeof d.at !== 'string' || !(now - Date.parse(d.at) < DRAFT_DAYS * 864e5)) return null;
  const look = d.look === 'same' || d.look === 'different' || d.look === 'unsure' ? d.look : null;
  return { note: typeof d.note === 'string' ? d.note : '', look, lesson: typeof d.lesson === 'string' ? d.lesson : '' };
}
