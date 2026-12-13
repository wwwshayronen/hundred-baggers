import type { Report } from '@hb/shared';
import type { PortfolioItem, ReportSummary } from '../api/types.ts';

/**
 * "Look back on your calls" — once a call (buy, watch, pass, sell) is a month old, you look at it again: what you
 * decided and why, what has happened since, and whether you'd make the same call today. Judging your own reasons
 * (not the price) is how a beginner gets better at this. Pure: no window, no storage.
 */

/** A call becomes worth a look-back once it's this old. */
export const LOOK_AFTER_DAYS = 30;
/** A stock you still own comes back for another look this long after your last one. */
export const LOOK_AGAIN_DAYS = 90;
/** Calls per look-back: a few minutes, not a chore. */
export const ROUND_SIZE = 3;
export const LESSON_MAX = 140;

export type CallKind = 'added' | 'watchlist' | 'passed' | 'sold';
export type LookVerdict = 'same' | 'different' | 'unsure';
export const LOOK_VERDICTS: readonly LookVerdict[] = ['same', 'different', 'unsure'];

/** One call you made, as it stands now. */
export interface PastCall {
  /** The report id. */
  id: string;
  ticker: string;
  name: string;
  kind: CallKind;
  /** When you made the call (ISO). */
  at: string;
  /** Your reason, in your words, if you wrote one. */
  reason?: string;
  /** For a stock in your 10: its slot (opens "Thinking of selling?"). */
  slot?: number;
  fitScore: number | null;
}

/** Your answer when you looked back at a call. */
export interface LookReview {
  id: string;
  ticker: string;
  kind: CallKind;
  /** The call this review was about (its `at`) — a new call on the same stock is due again. */
  callAt: string;
  /** When you looked back (ISO). */
  at: string;
  verdict: LookVerdict;
  /** A line for future you, if you wrote one. */
  lesson?: string;
}

/** Your look-backs: the latest review of each stock. Saved whole at `users/{uid}/learn/lookback`. */
export interface LookBackLog {
  reviews: Record<string, LookReview>;
}

export const emptyLog = (): LookBackLog => ({ reviews: {} });

const DAY = 864e5;
const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s));
export const daysSince = (iso: string, now = new Date()) => Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / DAY));

/** Every call you've made that can be looked back at — your 10, then your watchlist, passes and sells. */
export function pastCalls(reports: readonly ReportSummary[], holdings: readonly PortfolioItem[]): PastCall[] {
  const held = new Set(holdings.map((h) => h.reportId));
  const calls: PastCall[] = holdings.filter((h) => isIso(h.addedAt)).map((h) => ({
    id: h.reportId, ticker: h.ticker, name: h.name, kind: 'added', at: h.addedAt, reason: h.note?.trim() || undefined, slot: h.slot,
    fitScore: h.fitScore,
  }));
  for (const r of reports) {
    if (held.has(r.id)) continue;
    if (r.status !== 'watchlist' && r.status !== 'passed') continue;
    const sold = r.status === 'watchlist' && r.sold;
    const at = sold ? r.sold!.at : r.decidedAt;
    if (!isIso(at)) continue;
    calls.push({ id: r.id, ticker: r.ticker, name: r.name, kind: sold ? 'sold' : r.status, at, reason: r.decisionNote?.trim() || undefined, fitScore: r.fitScore });
  }
  return calls;
}

/** Is this call ready for a look-back? A month old, and not looked at since (stocks you own: again every 90 days). */
export function isDue(call: PastCall, log: LookBackLog, now = new Date()): boolean {
  if (daysSince(call.at, now) < LOOK_AFTER_DAYS) return false;
  const last = log.reviews[call.id];
  if (!last || last.callAt !== call.at || last.kind !== call.kind) return true;
  return call.kind === 'added' && daysSince(last.at, now) >= LOOK_AGAIN_DAYS;
}

/**
 * The calls ready for a look-back, best first: ones where you wrote a reason (there's something to test), then a mix
 * of kinds, then the oldest. `all` = every due call; `round` = the next few.
 */
export function dueCalls(calls: readonly PastCall[], log: LookBackLog, now = new Date()): { all: PastCall[]; round: PastCall[] } {
  const all = calls.filter((c) => isDue(c, log, now))
    .sort((a, b) => Number(!!b.reason) - Number(!!a.reason) || Date.parse(a.at) - Date.parse(b.at));
  const round: PastCall[] = [];
  const rest = [...all];
  // Prefer a call of a kind not in the round yet, so one look-back isn't three buys in a row.
  while (round.length < ROUND_SIZE && rest.length) {
    const i = Math.max(0, rest.findIndex((c) => !round.some((r) => r.kind === c.kind)));
    round.push(...rest.splice(i, 1));
  }
  return { all, round };
}

/** When the next call turns a month old (for the "nothing yet" state), or null if you've made no calls. */
export function nextDue(calls: readonly PastCall[], log: LookBackLog, now = new Date()): { call: PastCall; inDays: number } | null {
  const waiting = calls.filter((c) => !isDue(c, log, now))
    .map((c) => {
      const last = log.reviews[c.id];
      const reviewed = last && last.callAt === c.at && last.kind === c.kind;
      if (reviewed && c.kind !== 'added') return null;
      const from = reviewed ? Date.parse(last.at) + LOOK_AGAIN_DAYS * DAY : Date.parse(c.at) + LOOK_AFTER_DAYS * DAY;
      return { call: c, inDays: Math.max(1, Math.ceil((from - now.getTime()) / DAY)) };
    })
    .filter((x): x is { call: PastCall; inDays: number } => !!x)
    .sort((a, b) => a.inDays - b.inDays);
  return waiting[0] ?? null;
}

/** "4 months ago", "5 weeks ago" — how long ago the call was, in plain words. */
export function agoText(iso: string, now = new Date()): string {
  const d = daysSince(iso, now);
  if (d < 1) return 'today';
  if (d < 2) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  if (d < 365) return `${Math.round(d / 30.4)} months ago`;
  const y = Math.round(d / 365);
  return y === 1 ? 'a year ago' : `${y} years ago`;
}

export const dateText = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** "You added TIDE to your 10" — the call, in a sentence. */
export function callSentence(c: Pick<PastCall, 'kind' | 'ticker'>): string {
  switch (c.kind) {
    case 'added': return `You added ${c.ticker} to your 10`;
    case 'watchlist': return `You put ${c.ticker} on your watchlist`;
    case 'passed': return `You passed on ${c.ticker}`;
    case 'sold': return `You sold ${c.ticker}`;
  }
}

/** The question, asked of this kind of call. */
export function sameCallQuestion(c: Pick<PastCall, 'kind' | 'ticker'>): string {
  switch (c.kind) {
    case 'added': return `Knowing what you know now, would you still buy ${c.ticker}?`;
    case 'watchlist': return `Knowing what you know now, would you still wait on ${c.ticker}?`;
    case 'passed': return `Knowing what you know now, would you still pass on ${c.ticker}?`;
    case 'sold': return `Knowing what you know now, would you still sell ${c.ticker}?`;
  }
}

export function verdictLabel(v: LookVerdict, kind: CallKind): string {
  if (v === 'different') return 'No — I see it differently now';
  if (v === 'unsure') return 'Not sure';
  return { added: 'Yes — I’d still buy it', watchlist: 'Yes — I’d still wait', passed: 'Yes — I’d still pass', sold: 'Yes — I’d still sell' }[kind];
}

export type Tone = 'good' | 'ok' | 'bad';

/** What to do with your answer. `next` names the one place to go, if any. */
export interface Follow {
  tone: Tone;
  title: string;
  body: string;
  next?: { label: string; to: 'sell' | 'report' | 'story' };
}

export function followUp(c: Pick<PastCall, 'kind' | 'ticker' | 'reason' | 'slot'>, v: LookVerdict): Follow {
  if (v === 'same') {
    return c.kind === 'added'
      ? { tone: 'good', title: 'Your reason still holds', body: 'That’s what lets you sit through the drops. Owning a 100-bagger mostly means not selling it.' }
      : c.kind === 'passed'
        ? { tone: 'good', title: 'Still a no', body: 'Saying no to most ideas is part of the method — real 100-baggers are rare, and your 10 slots are worth waiting for.' }
        : c.kind === 'sold'
          ? { tone: 'good', title: 'You stand by the sale', body: 'Selling because the story changed — not because the price moved — is a call worth repeating.' }
          : { tone: 'good', title: 'Still worth the wait', body: 'Waiting for the thing you named is patient, not lazy. Check again when it happens.' };
  }
  if (v === 'different') {
    const body = 'Changing your mind is fine when the facts changed. Make sure it’s the company talking, not only the price.';
    return c.kind === 'added' && c.slot
      ? { tone: 'ok', title: 'You see it differently now', body, next: { label: 'Thinking of selling? Take the calm check', to: 'sell' } }
      : { tone: 'ok', title: 'You see it differently now', body, next: { label: `Open ${c.ticker}’s research to make a new call`, to: 'report' } };
  }
  return c.kind === 'added'
    ? { tone: 'ok', title: 'Not sure is an honest answer', body: 'Check the story: is what you bought it for still happening? That usually settles it.', next: { label: `Check ${c.ticker}’s story`, to: 'story' } }
    : { tone: 'ok', title: 'Not sure is an honest answer', body: 'Open the research and look for the one thing that would settle it — or ask Claude to keep digging.', next: { label: `Open ${c.ticker}’s research`, to: 'report' } };
}

export interface SinceItem {
  kind: 'dive' | 'story' | 'kept' | 'none';
  text: string;
  /** For a deep dive: its short answer. */
  detail?: string;
  /** Opens the deep dive (chapter day) on the report. */
  day?: number;
}

const chapterTime = (ch: Report['chapters'][number]) => Date.parse(ch.addedAt ?? `${ch.date}T09:00:00`);

/** What has happened since the call: new research from Claude, your own check-ups, times you nearly sold. */
export function sinceCall(call: Pick<PastCall, 'at' | 'kind'>, report: Pick<Report, 'chapters'> | null, holding?: Pick<PortfolioItem, 'storyCheck' | 'kept'> | null): SinceItem[] {
  const from = Date.parse(call.at);
  const items: SinceItem[] = [];
  for (const ch of report?.chapters ?? []) {
    if (ch.day > 1 && chapterTime(ch) > from) items.push({ kind: 'dive', text: `New research: ${ch.title}`, detail: ch.answer, day: ch.day });
  }
  const sc = holding?.storyCheck;
  if (sc && isIso(sc.at) && Date.parse(sc.at) > from) {
    const answers = [...sc.keep, ...sc.rethink];
    const good = answers.filter((a) => a === 'good').length;
    items.push({ kind: 'story', text: answers.length
      ? `You checked the story on ${dateText(sc.at)}: ${good} of ${answers.length} parts still holding`
      : `You checked the story on ${dateText(sc.at)}` });
  }
  const kept = (holding?.kept ?? []).filter((k) => isIso(k.at) && Date.parse(k.at) > from);
  if (kept.length) items.push({ kind: 'kept', text: kept.length === 1 ? `You thought about selling on ${dateText(kept[0]!.at)} and kept it` : `You thought about selling ${kept.length} times and kept it` });
  if (!items.length) {
    items.push({ kind: 'none', text: call.kind === 'added' || call.kind === 'watchlist'
      ? 'No new research or check-ups since. A quiet stretch is normal — most of the time, nothing important changes.'
      : 'Nothing new from Claude since. Your call rests on what you knew then.' });
  }
  return items;
}

export function cleanLesson(s: string): string | undefined {
  const t = s.replace(/\s+/g, ' ').trim().slice(0, LESSON_MAX);
  return t || undefined;
}

export function review(call: PastCall, verdict: LookVerdict, lesson: string, now = new Date()): LookReview {
  const l = cleanLesson(lesson);
  return { id: call.id, ticker: call.ticker, kind: call.kind, callAt: call.at, at: now.toISOString(), verdict, ...(l ? { lesson: l } : {}) };
}

export const withReview = (log: LookBackLog, r: LookReview): LookBackLog => ({ reviews: { ...log.reviews, [r.id]: r } });

/** Read a saved log, dropping anything malformed. */
export function cleanLookBack(raw: unknown): LookBackLog {
  const reviews: Record<string, LookReview> = {};
  const src = raw && typeof raw === 'object' ? (raw as { reviews?: unknown }).reviews : undefined;
  if (src && typeof src === 'object') {
    for (const [id, v] of Object.entries(src as Record<string, unknown>)) {
      const r = v as Partial<LookReview> | null;
      if (!r || typeof r !== 'object') continue;
      if (!isIso(r.at) || !isIso(r.callAt) || typeof r.ticker !== 'string') continue;
      if (!LOOK_VERDICTS.includes(r.verdict as LookVerdict)) continue;
      if (!['added', 'watchlist', 'passed', 'sold'].includes(r.kind as string)) continue;
      const lesson = typeof r.lesson === 'string' ? cleanLesson(r.lesson) : undefined;
      reviews[id] = { id, ticker: r.ticker, kind: r.kind as CallKind, callAt: r.callAt, at: r.at, verdict: r.verdict as LookVerdict, ...(lesson ? { lesson } : {}) };
    }
  }
  return { reviews };
}

/** Two copies of the log (device + account, or two devices): each stock keeps its newest review. */
export function mergeLookBack(a: LookBackLog, b: LookBackLog): LookBackLog {
  const reviews = { ...a.reviews };
  for (const [id, r] of Object.entries(b.reviews)) {
    const mine = reviews[id];
    if (!mine || Date.parse(r.at) > Date.parse(mine.at)) reviews[id] = r;
  }
  return { reviews };
}

/** "3 calls ready" / "Next in 12 days" — the line under the entry on History. */
export function lookBackLine(due: number, next: { inDays: number } | null): string {
  if (due) return `Would you make the same ${due === 1 ? 'call' : 'calls'} today? · about ${Math.min(due, ROUND_SIZE)} min`;
  if (next) return `Your next call is ready in ${next.inDays} ${next.inDays === 1 ? 'day' : 'days'}`;
  return 'Calls you make show up here a month later';
}

/** The summary at the end of a look-back. */
export function roundSummary(done: readonly LookReview[]): { title: string; body: string } {
  const n = done.length;
  const diff = done.filter((r) => r.verdict === 'different').length;
  const same = done.filter((r) => r.verdict === 'same').length;
  const title = n === 1 ? 'You looked back at 1 call' : `You looked back at ${n} calls`;
  if (!n) return { title: 'Nothing looked back at yet', body: 'Come back whenever you like — your calls will wait.' };
  const unsure = n - same - diff;
  const parts = [
    same ? `${same} still ${same === 1 ? 'holds' : 'hold'}` : '',
    diff ? `${diff} you see differently now` : '',
    unsure ? `${unsure} you’re not sure about` : '',
  ].filter(Boolean);
  const counts = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]!;
  if (diff) return { title, body: `${counts[0]!.toUpperCase()}${counts.slice(1)}. That’s the point of looking back: finding out before the market tells you.` };
  if (same === n) return { title, body: 'You’d make every one of them again. Reasons that hold up are the ones worth trusting next time.' };
  return { title, body: `${counts[0]!.toUpperCase()}${counts.slice(1)}. Not sure is honest — the research is one tap away whenever you want to settle it.` };
}
