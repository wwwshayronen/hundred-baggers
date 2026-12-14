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
      ? { tone: 'good', title: 'Your reason still holds', body: 'A reason that still holds is what helps people sit through drops — many of the biggest winners fell by half along the way.' }
      : c.kind === 'passed'
        ? { tone: 'good', title: 'Still a no', body: 'Saying no to most ideas is part of the method — real 100-baggers are rare, and your 10 slots are worth waiting for.' }
        : c.kind === 'sold'
          ? { tone: 'good', title: 'You stand by the sale', body: 'Selling because the story changed — not because the price moved — is the kind of reason worth trusting again.' }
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
  if (diff) return { title, body: `${counts[0]!.toUpperCase()}${counts.slice(1)}. That’s the point of looking back: you notice when your reasons change, not only when the price does.` };
  if (same === n) return { title, body: 'You’d make every one of them again. Holding up isn’t the same as being right — but it means you knew why you decided.' };
  return { title, body: `${counts[0]!.toUpperCase()}${counts.slice(1)}. Not sure is honest — the research is one tap away whenever you want to settle it.` };
}

/* ── Bringing it to people (M2): Today's card, the My 10 check-up line, "looked back" on History and the report ── */

/** After a look-back (or "Not now"), Today's card rests this long — a gentle ritual, not a daily nag. */
export const CARD_REST_DAYS = 14;

/** When you last looked back at anything, or null. */
export function lastLookedAt(log: LookBackLog): string | null {
  let last: string | null = null;
  for (const r of Object.values(log.reviews)) if (!last || Date.parse(r.at) > Date.parse(last)) last = r.at;
  return last;
}

/** Should Today offer a look-back? Only with calls ready, and not within two weeks of your last one or a "Not now". */
export function offerLookBack(o: { due: number; log: LookBackLog; snoozedAt?: string | null; now?: Date }): boolean {
  const now = o.now ?? new Date();
  if (o.due < 1) return false;
  if (o.snoozedAt && isIso(o.snoozedAt) && daysSince(o.snoozedAt, now) < CARD_REST_DAYS) return false;
  const last = lastLookedAt(o.log);
  return !last || daysSince(last, now) >= CARD_REST_DAYS;
}

const listText = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] ?? '');

/** Today's card copy: which calls are up first and how long it takes. */
export function lookBackCard(round: readonly Pick<PastCall, 'ticker'>[], due: number): { body: string; meta: string } {
  const names = listText(round.map((c) => c.ticker));
  const one = round.length === 1;
  const more = due - round.length;
  return {
    body: `Your ${one ? 'call' : 'calls'} on ${names} ${one ? 'is' : 'are'} a month old or more. Would you make ${one ? 'it' : 'them'} again? Judge your reason, not the price.`,
    meta: `about ${Math.min(due, ROUND_SIZE)} min${more > 0 ? ` · ${more} more after these` : ''}`,
  };
}

/** Your look-back at this exact call — not an older call on the same stock. */
export function reviewFor(log: LookBackLog, call: Pick<PastCall, 'id' | 'kind' | 'at'>): LookReview | null {
  const r = log.reviews[call.id];
  return r && r.kind === call.kind && r.callAt === call.at ? r : null;
}

const VERDICT_SHORT: Record<LookVerdict, string> = { same: 'still holds', different: 'you see it differently now', unsure: 'not sure yet' };

/** "Looked back 3 weeks ago · still holds" — for History rows and the report. */
export function lookedBackText(r: Pick<LookReview, 'at' | 'verdict'>, now = new Date()): string {
  return `Looked back ${agoText(r.at, now)} · ${VERDICT_SHORT[r.verdict]}`;
}

/** The line on My 10's "How your 10 look": stocks you own that are due a look-back, or your last one. */
export function holdingsLookRow(calls: readonly PastCall[], log: LookBackLog, now = new Date()): { tone: Tone; title: string; body: string; action?: string } | null {
  const held = calls.filter((c) => c.kind === 'added');
  const due = held.filter((c) => isDue(c, log, now));
  if (due.length) {
    const names = listText(due.slice(0, 3).map((c) => c.ticker)) + (due.length > 3 ? ` and ${due.length - 3} more` : '');
    return {
      tone: 'ok',
      title: due.length === 1 ? `${due[0]!.ticker} is due a look-back` : `${due.length} of your stocks are due a look-back`,
      body: `${due.length === 1 ? 'Bought' : `${names} — bought`} a month ago or more. Would you buy ${due.length === 1 ? 'it' : 'them'} again today? Judge the reason, not the price.`,
      action: 'Look back',
    };
  }
  const looked = held.map((c) => reviewFor(log, c)).filter((r): r is LookReview => !!r)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  if (!looked.length) return null;
  const last = looked[0]!;
  const next = nextDue(held, log, now);
  return {
    tone: 'good',
    title: 'Your reasons are checked',
    body: `Last look-back: ${last.ticker}, ${agoText(last.at, now)} — ${VERDICT_SHORT[last.verdict]}.${next ? ` Next one in ${next.inDays} ${next.inDays === 1 ? 'day' : 'days'}.` : ''}`,
  };
}

/* ── Your notes, used (M3): "Your rules from experience" on Learn, notes at the next decision, patterns ── */

/** A line you left for future you when you looked back at a call. */
export interface FutureNote {
  id: string;
  ticker: string;
  kind: CallKind;
  verdict: LookVerdict;
  /** When you looked back (ISO). */
  at: string;
  lesson: string;
}

/** Every note for future you, newest first. */
export function futureNotes(log: LookBackLog): FutureNote[] {
  return Object.values(log.reviews)
    .filter((r): r is LookReview & { lesson: string } => !!r.lesson)
    .map(({ id, ticker, kind, verdict, at, lesson }) => ({ id, ticker, kind, verdict, at, lesson }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** The decision you're about to make: buy (Add to my 10), wait (watchlist), pass, or sell (the sell check). */
export type NoteMoment = 'buy' | 'wait' | 'pass' | 'sell';

/** Which past calls are "the same kind of decision". */
const MOMENT_KINDS: Record<NoteMoment, readonly CallKind[]> = {
  buy: ['added'], wait: ['watchlist', 'passed'], pass: ['passed', 'watchlist'], sell: ['added', 'sold'],
};

/** How many notes to show at a decision: enough to remember, few enough to read. */
export const NOTES_AT_DECISION = 2;

/**
 * The notes worth seeing right before a decision: a note on this same stock first, then notes from the same kind of
 * call, then times you changed your mind (the sharpest lessons), newest first. Notes from an unrelated kind of call
 * that still hold are left out — they're about a different decision.
 */
export function notesFor(log: LookBackLog, moment: NoteMoment, about?: string, max = NOTES_AT_DECISION): { notes: FutureNote[]; total: number } {
  const all = futureNotes(log);
  const kinds = MOMENT_KINDS[moment];
  const rank = (n: FutureNote) => (n.id === about ? 0 : kinds.includes(n.kind) ? 1 : 2) * 2 + (n.verdict === 'different' ? 0 : 1);
  const fits = all.filter((n) => n.id === about || kinds.includes(n.kind) || n.verdict === 'different');
  // A stable sort keeps newest-first inside each rank.
  return { notes: [...fits].sort((a, b) => rank(a) - rank(b)).slice(0, max), total: all.length };
}

const NOTE_CALL: Record<CallKind, Record<LookVerdict, string>> = {
  added: { same: 'a buy that still holds', different: 'a buy you see differently now', unsure: 'a buy you’re not sure about' },
  watchlist: { same: 'a wait that still holds', different: 'a wait you see differently now', unsure: 'a wait you’re not sure about' },
  passed: { same: 'a pass that still holds', different: 'a pass you see differently now', unsure: 'a pass you’re not sure about' },
  sold: { same: 'a sale you stand by', different: 'a sale you see differently now', unsure: 'a sale you’re not sure about' },
};

/** "TIDE · a buy you see differently now · 3 weeks ago" — where a note came from. */
export function noteSource(n: Pick<FutureNote, 'ticker' | 'kind' | 'verdict' | 'at'>, now = new Date(), withTicker = true): string {
  const s = `${NOTE_CALL[n.kind][n.verdict]} · ${agoText(n.at, now)}`;
  return withTicker ? `${n.ticker} · ${s}` : `${s[0]!.toUpperCase()}${s.slice(1)}`;
}

/** What your reasons keep coming back to. Checked in this order, so "debt" wins a tie with "the numbers". */
export const THEMES = [
  { id: 'price', label: 'the price', re: /\b(expensive|price[ds]?|pricey|valuation|overvalued|p\/?e|cheap)\b/i },
  { id: 'debt', label: 'debt', re: /\b(debts?|borrow\w*|loans?|leverage)\b/i },
  { id: 'understand', label: 'not understanding the business', re: /\b(understand\w*|confus\w*|complicated)\b/i },
  { id: 'story', label: 'the story', re: /\b(story|believe|moat|rivals?|copy|hype|excit\w*)\b/i },
  { id: 'results', label: 'waiting for results', re: /\b(results?|next year|quarter\w*)\b/i },
  { id: 'risk', label: 'risk', re: /\brisk\w*\b/i },
  { id: 'numbers', label: 'the numbers', re: /\b(numbers|growth|growing|margins?|profits?|profitable|revenue|sales|cash|earn\w*|makes? money)\b/i },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

/** The themes one reason touches (each at most once). */
export const reasonThemes = (text: string): ThemeId[] => THEMES.filter((t) => t.re.test(text)).map((t) => t.id);

export interface CallPattern {
  id: string;
  text: string;
  detail: string;
}

const PATTERN_KINDS: readonly { kind: CallKind; noun: string; lead: (label: string) => string }[] = [
  { kind: 'passed', noun: 'passes', lead: (l) => `Most of your passes come down to ${l}` },
  { kind: 'watchlist', noun: 'waits', lead: (l) => `Most of your waits come down to ${l}` },
  { kind: 'added', noun: 'buys', lead: (l) => `Most of your buys rest on ${l}` },
];

/**
 * Patterns in your calls: what your written reasons keep coming back to (per kind of call, only with 2+ reasons and a
 * theme in at least half of them), and — once you've looked back at 3+ calls — how your calls have held up.
 * Descriptions, not grades: a pattern shows what you weigh most.
 */
export function callPatterns(calls: readonly PastCall[], log: LookBackLog): CallPattern[] {
  const out: CallPattern[] = [];
  for (const { kind, noun, lead } of PATTERN_KINDS) {
    const reasons = calls.filter((c) => c.kind === kind && c.reason).map((c) => reasonThemes(c.reason!));
    if (reasons.length < 2) continue;
    let best: { id: ThemeId; label: string; n: number } | null = null;
    for (const t of THEMES) {
      const n = reasons.filter((r) => r.includes(t.id)).length;
      if (n > (best?.n ?? 0)) best = { id: t.id, label: t.label, n };
    }
    if (!best || best.n < 2 || best.n * 2 < reasons.length) continue;
    const of = best.n === reasons.length ? (best.n === 2 ? 'Both' : `All ${best.n}`) : `${best.n} of the ${reasons.length}`;
    out.push({ id: `${kind}-${best.id}`, text: lead(best.label), detail: `${of} ${noun} you wrote a reason for mention it.` });
  }
  const reviews = Object.values(log.reviews);
  if (reviews.length >= 3) {
    const changed = PATTERN_KINDS
      .map(({ kind, noun }) => ({ noun, total: reviews.filter((r) => r.kind === kind).length, diff: reviews.filter((r) => r.kind === kind && r.verdict === 'different').length }))
      .find((k) => k.diff >= 2);
    const same = reviews.filter((r) => r.verdict === 'same').length;
    if (changed) {
      out.push({ id: 'changed', text: `You changed your mind on ${changed.diff} of ${changed.total} ${changed.noun}`, detail: 'Worth asking what those calls had in common — that’s a rule waiting to be written.' });
    } else if (same * 4 >= reviews.length * 3) {
      out.push({ id: 'holds', text: `You’d make ${same} of your ${reviews.length} calls again`, detail: 'Steady so far. Keep writing your reasons down so each look-back has something to check.' });
    }
  }
  return out;
}
