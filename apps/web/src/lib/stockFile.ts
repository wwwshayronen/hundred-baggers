import type { BuyAnswers, CallKind, KeptMoment, Report, StoryCheck, TipRequest } from '@hb/shared';
import { scoreJourney } from './deepDives.ts';
import { pendingQuestion, questionText } from './digQuestion.ts';
import { beforeLine } from './preBuy.ts';
import { agoText, verdictLabel, type LookReview } from './lookBack.ts';
import { pastSales, reasonWords, saleWhy } from './sellCheck.ts';
import { verdict as storyVerdict } from './storyCheck.ts';
import { talkSentence, whoText, leanOf, type Talk } from './talks.ts';
import { answeredOn, isLateTip, VERDICT_SHORT } from './yourTips.ts';

/**
 * "Your file on a stock" — everything that happened between you and one company, in one timeline: Claude's research
 * and deep dives, the tip you asked about, your call and your reason, story check-ups, times you nearly sold, and
 * your look-backs. Today these live on five different screens; a beginner judging a call needs them side by side —
 * above all *what you thought then* next to *what the research says now*. Pure: no window, no storage.
 */

export type MomentKind = 'researched' | 'dive' | 'tip' | 'call' | 'asked' | 'story' | 'kept' | 'sold' | 'lookback' | 'talk' | 'waiting';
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
  /** One more plain line, under your words. */
  after?: string;
  tone: MomentTone;
  /** Something you did (vs. something Claude did). */
  mine: boolean;
  /** A deep dive: its chapter day (opens it on the Deep dives tab). */
  day?: number;
  /** A deep dive: how it moved the fit score. */
  change?: number;
  /** A call: which one. */
  call?: 'added' | 'watchlist' | 'passed';
  /** Not happened yet (the deep dive you're waiting on): shown first, labelled "Coming up", not counted as a moment. */
  upcoming?: boolean;
}

/** The holding fields the file reads (from My 10). */
export interface FileHolding {
  addedAt: string;
  note?: string;
  storyCheck?: StoryCheck;
  kept?: KeptMoment[];
  before?: BuyAnswers;
}

export interface FileInput {
  report: Pick<Report, 'id' | 'ticker' | 'createdAt' | 'fitScore' | 'chapters' | 'status' | 'decisionNote' | 'decidedAt' | 'sold'>
    & Partial<Pick<Report, 'question' | 'mustGoRight' | 'earlier'>>;
  /** This stock in your 10, if it is. */
  holding?: FileHolding | null;
  /** Your latest look-back at this stock. */
  review?: Pick<LookReview, 'at' | 'verdict' | 'kind' | 'lesson'> | null;
  /** Your tips (the one about this stock is picked out). */
  tips?: readonly TipRequest[];
  /** What people you trust said about it. */
  talks?: readonly Talk[];
}

/** Your current call on the stock — what "then vs now" compares against. */
export interface FileCall {
  kind: CallKind;
  at: string;
  /** You owned it before, sold it and bought it back. */
  again?: boolean;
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
  /** The deep dive you're waiting on (not happened yet, so not in `moments`) — shown above the timeline. */
  waiting: Moment | null;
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
  if (h && isIso(h.addedAt)) return { kind: 'added', at: h.addedAt, ...(pastSales(r).length ? { again: true } : {}) };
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
  const when = call.again ? 'when you bought it back' : WHEN[call.kind];
  const divesText = dives ? ` after ${dives} deep dive${dives === 1 ? '' : 's'}` : '';
  return {
    when, ago, then, now: current, dives, tone,
    text: `Fit ${then.toFixed(1)} ${when} (${ago}), ${current.toFixed(1)} now${divesText} — ${how}.`,
  };
}

/** The tip you asked about this stock — matched by the report it led to, or by its ticker. */
export function tipFor(report: Pick<Report, 'id' | 'ticker'>, tips: readonly TipRequest[] = []): TipRequest | undefined {
  const t = report.ticker.toLowerCase();
  return tips.find((x) => (x.answer ?? x.previous)?.reportId === report.id)
    ?? tips.find((x) => (x.answer ?? x.previous)?.ticker?.toLowerCase() === t || x.key === t);
}

/** The sale and its call are saved together, but stamped by two clocks (this phone, the server). */
const SAME_CALL = 10 * 60e3;

const scoreText = (n: number) => `fit ${n.toFixed(1)}`;

/** The report fields your own moments read — a History summary has them too (minus the question). */
export type YourInput = Omit<FileInput, 'report'> & {
  report: Pick<Report, 'id' | 'ticker' | 'status' | 'decisionNote' | 'decidedAt' | 'sold'> & Partial<Pick<Report, 'question' | 'mustGoRight' | 'earlier'>>;
};

/** Into your 10, for the first time or back again. A sale from before reasons were kept has no note at all: say nothing. */
function boughtMoment(o: Pick<FileHolding, 'addedAt' | 'note' | 'before'>, again: boolean): Moment {
  const note = o.note?.trim();
  const after = beforeLine(o.before);
  return { kind: 'call', call: 'added', at: o.addedAt, title: again ? 'You bought it back' : 'You added it to your 10', tone: 'good', mine: true,
    ...(note ? { quote: { label: again ? 'Why you bought it back' : 'Why you bought it', text: note } } : o.note === undefined ? {} : { detail: 'No reason written down' }), ...(after ? { after } : {}) };
}

/** What you did while you owned it: your last story check and the times you nearly sold (they stay after you sell). */
function ownedMoments(o: Pick<FileHolding, 'storyCheck' | 'kept'>): Moment[] {
  const moments: Moment[] = [];
  const sc = o.storyCheck;
  if (sc && isIso(sc.at)) {
    const all = [...sc.keep, ...sc.rethink];
    const v = storyVerdict(sc);
    const good = all.filter((a) => a === 'good').length;
    moments.push({ kind: 'story', at: sc.at, title: 'You checked the story', tone: v?.tone ?? 'neutral', mine: true,
      detail: all.length ? `${v ? `${v.title} · ` : ''}${good} of ${all.length} parts still holding` : undefined });
  }
  for (const k of o.kept ?? []) {
    if (!isIso(k.at)) continue;
    moments.push({ kind: 'kept', at: k.at, title: k.part ? 'You sold part and kept the rest' : 'You thought about selling — and kept it',
      detail: `The reason then: ${reasonWords(k.reason)}`, tone: 'ok', mine: true });
  }
  return moments;
}

/** Your side of the file: the tip you asked, your call in your words, check-ups, kept moments, your look-back. */
export function yourMoments(input: YourInput, now = new Date()): Moment[] {
  const { report: r, holding: h, review } = input;
  const moments: Moment[] = [];
  // The tip that brought it to you.
  const tip = tipFor(r, input.tips);
  if (tip && isIso(tip.askedAt)) {
    const answered = tip.answer ? `Claude answered ${agoText(answeredOn(tip), now)}: ${VERDICT_SHORT[tip.answer.verdict].toLowerCase()}` : isLateTip(tip, now) ? 'No answer yet — it’s late' : 'Waiting for Claude’s answer';
    moments.push({ kind: 'tip', at: tip.askedAt, title: 'You asked Claude to check a tip about it', detail: answered, tone: 'neutral', mine: true });
  }

  // Every time you sold it. The latest one is where things stand unless you own it again; any later call (you passed,
  // or asked for more research) is a moment of its own.
  const sales = pastSales(r).filter((s) => isIso(s.at));
  const sold = !h && r.status !== 'added' && r.sold && isIso(r.sold.at) ? r.sold : null;
  const calledAgain = !!sold && (r.status !== 'watchlist' || (isIso(r.decidedAt) && time(r.decidedAt) - time(sold.at) > SAME_CALL));

  // Your call, in your words.
  if (h && isIso(h.addedAt)) {
    moments.push(boughtMoment(h, sales.length > 0));
  } else if (sold && !calledAgain) {
    // The sale is your current call: added below.
  } else if (r.status === 'researching' && isIso(r.decidedAt)) {
    const q = r.question ? questionText(r.question, r.mustGoRight) : null;
    moments.push({ kind: 'asked', at: r.decidedAt, title: 'You asked Claude to keep researching', tone: 'neutral', mine: true,
      ...(q ? { quote: { label: 'Your question', text: q } } : { detail: 'You let Claude choose what to dig into' }) });
  } else if ((r.status === 'watchlist' || r.status === 'passed') && isIso(r.decidedAt)) {
    const note = r.decisionNote?.trim();
    const watch = r.status === 'watchlist';
    moments.push({ kind: 'call', call: r.status, at: r.decidedAt, title: watch ? 'You put it on your watchlist' : 'You passed on it', tone: watch ? 'ok' : 'neutral', mine: true,
      ...(note ? { quote: { label: 'Your reason', text: note } } : { detail: 'No reason written down' }) });
  }

  // Each time you owned and sold it, whatever you called it since: when you bought it and why, what you did, why it left.
  sales.forEach((s, i) => {
    if (isIso(s.addedAt)) moments.push(boughtMoment(s, i > 0));
    moments.push(...ownedMoments(s));
    const why = saleWhy(s, s.at === sold?.at && !calledAgain ? r.decisionNote : undefined);
    moments.push({ kind: 'sold', at: s.at, title: s.swappedFor ? `You swapped it for ${s.swappedFor}` : 'You sold it', detail: 'It moved to your watchlist', tone: 'ok', mine: true,
      ...(why ? { quote: why } : {}) });
  });
  if (h) moments.push(...ownedMoments(h));

  // What someone you trust said.
  for (const t of input.talks ?? []) {
    moments.push({ kind: 'talk', at: t.at, title: `You talked it over with ${whoText(t.who)}`, detail: talkSentence(t), tone: leanOf(t.lean).tone, mine: true,
      ...(t.words ? { quote: { label: 'What they said', text: t.words } } : {}) });
  }

  // Your look-back.
  if (review && isIso(review.at)) {
    const lesson = review.lesson?.trim();
    moments.push({ kind: 'lookback', at: review.at, title: 'You looked back at your call', detail: verdictLabel(review.verdict, review.kind),
      tone: review.verdict === 'same' ? 'good' : review.verdict === 'different' ? 'bad' : 'ok', mine: true,
      ...(lesson ? { quote: { label: 'Your note for future you', text: lesson } } : {}) });
  }

  return moments;
}

/**
 * "7 moments" for a History row: Claude's first look and deep dives (one per research day) plus yours.
 * 0 when you haven't done anything with the stock — it has no file then.
 */
export function fileCount(input: YourInput & { days: number }, now = new Date()): number {
  const mine = yourMoments(input, now).length;
  return mine ? Math.max(1, input.days) + mine : 0;
}

/** The deep dive you're waiting on, while you're researching the stock: your question, or "Claude chooses". */
export function waitingMoment(r: FileInput['report'], now = new Date()): Moment | null {
  if (r.status !== 'researching' || !isIso(r.decidedAt)) return null;
  const pending = pendingQuestion(r);
  const after = r.chapters.some((ch) => ch.day > 1 && time(chapterAt(ch)) > time(r.decidedAt!));
  if (!pending && (r.question || after)) return null;
  return {
    kind: 'waiting', at: now.toISOString(), upcoming: true, mine: false, tone: 'neutral',
    title: 'Claude’s next deep dive',
    // Your question itself is quoted right below (on "You asked Claude to keep researching"), so it isn't repeated here.
    detail: pending ? 'It answers your question — on Today when it’s ready' : 'On what matters most next — on Today when it’s ready',
  };
}

/** Everything between you and this stock, newest first. */
export function buildStockFile(input: FileInput, now = new Date()): StockFile {
  const { report: r } = input;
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

  moments.push(...yourMoments(input, now));

  // Newest first; on the same moment, yours after Claude's research (you read, then decided).
  const order: Record<MomentKind, number> = { researched: 0, dive: 1, tip: 2, talk: 2, call: 3, asked: 3, story: 4, kept: 5, sold: 6, lookback: 7, waiting: 8 };
  moments.sort((a, b) => time(b.at) - time(a.at) || order[b.kind] - order[a.kind]);

  const call = currentCall(input);
  return { moments, waiting: waitingMoment(r, now), mine: moments.filter((m) => m.mine).length, call, thenNow: thenNow(r, call, now) };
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

/** "7 moments · fit 7.1 → 8.2 since you bought it" — the one line that points to the file from elsewhere. */
export function fileLine(file: Pick<StockFile, 'moments' | 'thenNow'>): string {
  const n = file.moments.length;
  const count = `${n} moment${n === 1 ? '' : 's'}`;
  const t = file.thenNow;
  return t ? `${count} · fit ${t.then.toFixed(1)} → ${t.now.toFixed(1)} since ${t.when.replace(/^when /, '')}` : count;
}

/** The short then-vs-now verdict: "Case stronger" / "Case weaker" / "About the same". */
export function caseWord(tone: MomentTone): string {
  return tone === 'good' ? 'Case stronger' : tone === 'bad' ? 'Case weaker' : 'About the same';
}

/** How a deep dive moved the fit score: "fit +0.4" / "fit −0.3" / "fit unchanged" (true minus sign). */
export function changeText(change: number | undefined): string | null {
  if (change === undefined || !Number.isFinite(change)) return null;
  const c = round1(change);
  if (Math.abs(c) < 0.05) return 'fit unchanged';
  return `fit ${c > 0 ? '+' : '\u2212'}${Math.abs(c).toFixed(1)}`;
}

const stop = (s: string) => (/[.!?…”"]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/**
 * The whole row as one sentence for a screen reader — so a timeline row isn't read as five loose fragments:
 * "Jun 20, 2025, you: You added it to your 10. Why you bought it: “Ferries are going electric.”"
 * "Dec 1, Claude: Deep dive: Who pays for the new hulls? Fit up 0.4. Two operators signed …"
 */
export function momentSentence(m: Moment, now = new Date()): string {
  const who = m.mine ? 'you' : 'Claude';
  const head = m.upcoming ? 'Coming up, from Claude' : `${momentDate(m.at, now)}, ${who}`;
  const parts = [`${head}: ${stop(m.title)}`];
  if (m.kind === 'dive') {
    const c = m.change === undefined ? null : round1(m.change);
    if (c !== null && Number.isFinite(c)) parts.push(Math.abs(c) < 0.05 ? 'Fit score unchanged.' : `Fit score ${c > 0 ? 'up' : 'down'} ${Math.abs(c).toFixed(1)}.`);
  }
  if (m.detail) parts.push(stop(m.detail));
  if (m.quote) parts.push(`${m.quote.label}: “${m.quote.text.trim().replace(/^[“"]|[”"]$/g, '')}”`);
  if (m.after) parts.push(stop(m.after));
  return parts.join(' ');
}
