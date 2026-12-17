import type { CallKind, KeptMoment, Report, StoryCheck, TipRequest } from '@hb/shared';
import { scoreJourney } from './deepDives.ts';
import { agoText, verdictLabel, type LookReview } from './lookBack.ts';
import { reasonWords, soldReasonText } from './sellCheck.ts';
import { verdict as storyVerdict } from './storyCheck.ts';
import { answeredOn, VERDICT_SHORT } from './yourTips.ts';

/**
 * "Your file on a stock" — everything that happened between you and one company, in one timeline: Claude's research
 * and deep dives, the tip you asked about, your call and your reason, story check-ups, times you nearly sold, and
 * your look-backs. Today these live on five different screens; a beginner judging a call needs them side by side —
 * above all *what you thought then* next to *what the research says now*. Pure: no window, no storage.
 */

export type MomentKind = 'researched' | 'dive' | 'tip' | 'call' | 'story' | 'kept' | 'sold' | 'lookback';
export type MomentTone = 'good' | 'ok' | 'bad' | 'neutral';

export interface Moment {
  kind: MomentKind;
  /** When it happened (ISO). */
  at: string;
  title: string;
  /** One plain line under the title. */
  detail?: string;
  /** Your own words, shown as a quote. */
  quote?: { label: string; text: string };
  tone: MomentTone;
  /** Something you did (vs. something Claude did). */
  mine: boolean;
  /** A deep dive: its chapter day (opens it on the Deep dives tab). */
  day?: number;
  /** A deep dive: how it moved the fit score. */
  change?: number;
  /** A call: which one. */
  call?: 'added' | 'watchlist' | 'passed';
}

/** The holding fields the file reads (from My 10). */
export interface FileHolding {
  addedAt: string;
  note?: string;
  storyCheck?: StoryCheck;
  kept?: KeptMoment[];
}

export interface FileInput {
  report: Pick<Report, 'id' | 'ticker' | 'createdAt' | 'fitScore' | 'chapters' | 'status' | 'decisionNote' | 'decidedAt' | 'sold'>;
  /** This stock in your 10, if it is. */
  holding?: FileHolding | null;
  /** Your latest look-back at this stock. */
  review?: Pick<LookReview, 'at' | 'verdict' | 'kind' | 'lesson'> | null;
  /** Your tips (the one about this stock is picked out). */
  tips?: readonly TipRequest[];
}

/** Your current call on the stock — what "then vs now" compares against. */
export interface FileCall {
  kind: CallKind;
  at: string;
}

export interface ThenNow {
  /** "when you bought it" */
  when: string;
  /** "3 months ago" */
  ago: string;
  then: number;
  now: number;
  /** Deep dives since your call. */
  dives: number;
  tone: MomentTone;
  /** One sentence for screen readers and the summary line. */
  text: string;
}

export interface StockFile {
  /** Newest first. */
  moments: Moment[];
  /** Moments that are yours (a call, a check-up, a look-back, a tip). The file only shows when there's one. */
  mine: number;
  call: FileCall | null;
  thenNow: ThenNow | null;
}

const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s));
const time = (iso: string) => Date.parse(iso);
const chapterAt = (ch: Report['chapters'][number]) => ch.addedAt ?? `${ch.date}T09:00:00`;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** The call you have on it now, with its date — null if you haven't decided (or the date is missing). */
export function currentCall(input: Pick<FileInput, 'report' | 'holding'>): FileCall | null {
  const { report: r, holding: h } = input;
  if (h && isIso(h.addedAt)) return { kind: 'added', at: h.addedAt };
  if (r.status === 'watchlist' && r.sold && isIso(r.sold.at)) return { kind: 'sold', at: r.sold.at };
  if ((r.status === 'watchlist' || r.status === 'passed') && isIso(r.decidedAt)) return { kind: r.status, at: r.decidedAt };
  return null;
}

/** The fit score as it stood on a date: the score after the last chapter written by then. */
export function fitOn(report: Pick<Report, 'fitScore' | 'chapters'>, iso: string): number {
  const steps = scoreJourney(report);
  const at = time(iso);
  let score = steps[0]?.scoreAfter ?? report.fitScore;
  report.chapters.forEach((ch, i) => {
    if (time(chapterAt(ch)) <= at) score = steps[i]!.scoreAfter;
  });
  return round1(score);
}

const WHEN: Record<CallKind, string> = {
  added: 'when you bought it',
  watchlist: 'when you started watching',
  passed: 'when you passed',
  sold: 'when you sold',
};

/** "Fit 7.1 when you bought it, 8.2 now — the case got stronger." Nothing if you haven't made a call. */
export function thenNow(report: Pick<Report, 'fitScore' | 'chapters'>, call: FileCall | null, now = new Date()): ThenNow | null {
  if (!call) return null;
  const then = fitOn(report, call.at);
  const current = round1(report.fitScore);
  const diff = round1(current - then);
  const dives = report.chapters.filter((ch) => ch.day > 1 && time(chapterAt(ch)) > time(call.at)).length;
  const tone: MomentTone = Math.abs(diff) < 0.05 ? 'neutral' : diff > 0 ? 'good' : 'bad';
  const how = tone === 'neutral' ? 'about the same case' : tone === 'good' ? 'the case got stronger' : 'the case got weaker';
  const ago = agoText(call.at, now);
  const divesText = dives ? ` after ${dives} deep dive${dives === 1 ? '' : 's'}` : '';
  return {
    when: WHEN[call.kind], ago, then, now: current, dives, tone,
    text: `Fit ${then.toFixed(1)} ${WHEN[call.kind]} (${ago}), ${current.toFixed(1)} now${divesText} — ${how}.`,
  };
}

/** The tip you asked about this stock — matched by the report it led to, or by its ticker. */
export function tipFor(report: Pick<Report, 'id' | 'ticker'>, tips: readonly TipRequest[] = []): TipRequest | undefined {
  const t = report.ticker.toLowerCase();
  return tips.find((x) => x.answer?.reportId === report.id)
    ?? tips.find((x) => x.answer?.ticker?.toLowerCase() === t || x.key === t);
}

const scoreText = (n: number) => `fit ${n.toFixed(1)}`;

/** Everything between you and this stock, newest first. */
export function buildStockFile(input: FileInput, now = new Date()): StockFile {
  const { report: r, holding: h, review } = input;
  const moments: Moment[] = [];
  const steps = scoreJourney(r);

  // Claude's research: the first report, then each deep dive.
  r.chapters.forEach((ch, i) => {
    const at = i === 0 && isIso(r.createdAt) ? r.createdAt : chapterAt(ch);
    if (!isIso(at)) return;
    if (ch.day <= 1) {
      moments.push({ kind: 'researched', at, title: 'Claude researched it', detail: `First look · ${scoreText(steps[i]!.scoreAfter)}`, tone: 'neutral', mine: false });
    } else {
      moments.push({
        kind: 'dive', at, title: `Deep dive: ${ch.title}`, detail: ch.answer, tone: ch.scoreChange > 0.04 ? 'good' : ch.scoreChange < -0.04 ? 'bad' : 'neutral',
        mine: false, day: ch.day, change: ch.scoreChange,
      });
    }
  });
  if (!r.chapters.length && isIso(r.createdAt)) {
    moments.push({ kind: 'researched', at: r.createdAt, title: 'Claude researched it', detail: `First look · ${scoreText(r.fitScore)}`, tone: 'neutral', mine: false });
  }

  // The tip that brought it to you.
  const tip = tipFor(r, input.tips);
  if (tip && isIso(tip.askedAt)) {
    const answered = tip.answer ? `Claude answered ${agoText(answeredOn(tip), now)}: ${VERDICT_SHORT[tip.answer.verdict].toLowerCase()}` : 'Waiting for Claude’s answer';
    moments.push({ kind: 'tip', at: tip.askedAt, title: 'You asked Claude to check a tip about it', detail: answered, tone: 'neutral', mine: true });
  }

  // Your call, in your words.
  if (h && isIso(h.addedAt)) {
    const note = h.note?.trim();
    moments.push({ kind: 'call', call: 'added', at: h.addedAt, title: 'You added it to your 10', tone: 'good', mine: true,
      ...(note ? { quote: { label: 'Why you bought it', text: note } } : { detail: 'No reason written down' }) });
  } else if (r.status === 'watchlist' && r.sold && isIso(r.sold.at)) {
    if (isIso(r.sold.addedAt)) moments.push({ kind: 'call', call: 'added', at: r.sold.addedAt, title: 'You added it to your 10', tone: 'good', mine: true });
    const note = r.decisionNote?.trim();
    moments.push({ kind: 'sold', at: r.sold.at, title: 'You sold it', detail: 'It moved to your watchlist', tone: 'ok', mine: true,
      ...(note ? { quote: { label: 'Why you sold', text: soldReasonText(note) } } : {}) });
  } else if ((r.status === 'watchlist' || r.status === 'passed') && isIso(r.decidedAt)) {
    const note = r.decisionNote?.trim();
    const watch = r.status === 'watchlist';
    moments.push({ kind: 'call', call: r.status, at: r.decidedAt, title: watch ? 'You put it on your watchlist' : 'You passed on it', tone: watch ? 'ok' : 'neutral', mine: true,
      ...(note ? { quote: { label: 'Your reason', text: note } } : { detail: 'No reason written down' }) });
  }

  // Your check-ups while you owned it.
  const sc = h?.storyCheck;
  if (sc && isIso(sc.at)) {
    const all = [...sc.keep, ...sc.rethink];
    const v = storyVerdict(sc);
    const good = all.filter((a) => a === 'good').length;
    moments.push({ kind: 'story', at: sc.at, title: 'You checked the story', tone: v?.tone ?? 'neutral', mine: true,
      detail: all.length ? `${v ? `${v.title} · ` : ''}${good} of ${all.length} parts still holding` : undefined });
  }
  for (const k of h?.kept ?? []) {
    if (!isIso(k.at)) continue;
    moments.push({ kind: 'kept', at: k.at, title: k.part ? 'You sold part and kept the rest' : 'You thought about selling — and kept it',
      detail: `The reason then: ${reasonWords(k.reason)}`, tone: 'ok', mine: true });
  }

  // Your look-back.
  if (review && isIso(review.at)) {
    const lesson = review.lesson?.trim();
    moments.push({ kind: 'lookback', at: review.at, title: 'You looked back at your call', detail: verdictLabel(review.verdict, review.kind),
      tone: review.verdict === 'same' ? 'good' : review.verdict === 'different' ? 'bad' : 'ok', mine: true,
      ...(lesson ? { quote: { label: 'Your note for future you', text: lesson } } : {}) });
  }

  // Newest first; on the same moment, yours after Claude's research (you read, then decided).
  const order: Record<MomentKind, number> = { researched: 0, dive: 1, tip: 2, call: 3, story: 4, kept: 5, sold: 6, lookback: 7 };
  moments.sort((a, b) => time(b.at) - time(a.at) || order[b.kind] - order[a.kind]);

  const call = currentCall(input);
  return { moments, mine: moments.filter((m) => m.mine).length, call, thenNow: thenNow(r, call, now) };
}

/** How many moments the file shows before "Show all". */
export const FILE_PREVIEW = 4;

/** "Show all 7 moments" — nothing when everything already fits. */
export function showAllLabel(total: number, preview = FILE_PREVIEW): string | null {
  return total > preview ? `Show all ${total} moments` : null;
}

/** "Dec 3" this year, "Dec 3, 2025" before — the date on a timeline row. */
export function momentDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('en-US', sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
