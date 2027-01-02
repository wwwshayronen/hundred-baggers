import type { Holding, KeptMoment, SoldRecord, StoryCheck } from '@hb/shared';
import type { Route } from '../app/routes.ts';
import { withBefore } from './preBuy.ts';
import { startingAnswers, verdict, type Verdict } from './storyCheck.ts';
import { heldFor } from './thesis.ts';

/**
 * "Thinking of selling?" — a calm, two-minute check before a beginner sells a holding.
 * The 100-bagger method's biggest trap is selling a future winner during a scary drop
 * (or right after a nice gain); the right reason to sell is a broken story. Pure logic:
 * the sell-check screen renders it. Never tells anyone to buy or sell — it explains how
 * the method thinks about their reason and leaves the call to them.
 */

export type SellReason = 'price-drop' | 'big-gain' | 'story-broke' | 'better-idea' | 'need-money' | 'unsure' | 'mistake';

export interface ReasonOption { id: SellReason; label: string; hint: string }

/** The reasons a beginner actually has, in the order they're most common. */
export const SELL_REASONS: ReasonOption[] = [
  { id: 'price-drop', label: 'The price dropped a lot', hint: 'It’s down and it doesn’t feel good' },
  { id: 'big-gain', label: 'It went up a lot', hint: 'Lock in the gain before it’s gone?' },
  { id: 'story-broke', label: 'Something about the company changed', hint: 'Results, news, the boss, a rival' },
  { id: 'better-idea', label: 'I found a better idea', hint: 'I want this slot for another stock' },
  { id: 'need-money', label: 'I need the money', hint: 'For something in my life' },
  { id: 'unsure', label: 'I’m just not sure about it anymore', hint: 'Hard to say why' },
  { id: 'mistake', label: 'I added it by mistake', hint: 'Just take it out' },
];

export const findReason = (id: SellReason | null | undefined) => SELL_REASONS.find((r) => r.id === id) ?? null;

/** How the method leans for this reason — shown as a calm label, never as an instruction. */
export type Leaning = 'hold' | 'sell-ok' | 'depends';
export const LEANING_LABEL: Record<Leaning, string> = {
  hold: 'Usually a reason to hold',
  'sell-ok': 'A sound reason to sell',
  depends: 'It depends — look closer',
};

export interface GuideLink { label: string; hint: string; to: Route }

export interface SellGuide {
  leaning: Leaning;
  title: string;
  body: string;
  /** Questions to answer honestly before deciding. */
  questions: string[];
  /** A line about this holding's own last check-up, when it adds something. */
  storyLine: { tone: Verdict['tone'] | 'none'; text: string } | null;
  /** Show the "Is the story still true?" check-up right inside the flow. */
  offerStoryCheck: boolean;
  /** A sharper step for this reason: tick which "rethink if" items happened, or pick the stock you'd swap to. */
  extra: 'changed' | 'swap' | null;
  links: GuideLink[];
}

export interface SellContext {
  reportId: string;
  addedAt: string;
  storyCheck?: StoryCheck;
  /** Lengths of the research's two lists, to line up a saved check-up with them. */
  keepLen: number;
  rethinkLen: number;
}

const DAY = 864e5;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });

/** What this holding's latest story check-up says, if it lines up with the current research. */
export function lastStory(ctx: SellContext): (Verdict & { at: string }) | null {
  if (!ctx.storyCheck) return null;
  const a = startingAnswers(ctx.storyCheck, ctx.keepLen, ctx.rethinkLen);
  const all = [...a.keep, ...a.rethink];
  if (!all.length || all.some((x) => x === null)) return null;
  const v = verdict({ keep: a.keep as StoryCheck['keep'], rethink: a.rethink as StoryCheck['rethink'] });
  return v ? { ...v, at: ctx.storyCheck.at } : null;
}

function storyLine(ctx: SellContext, now: number): SellGuide['storyLine'] {
  if (!ctx.storyCheck) return { tone: 'none', text: 'You haven’t checked the story since you bought it. It takes two minutes and answers most of this.' };
  const days = Math.floor((now - new Date(ctx.storyCheck.at).getTime()) / DAY);
  const when = days < 1 ? 'today' : `on ${shortDate(ctx.storyCheck.at)}`;
  const stale = days >= 90 ? ' That was a while ago — worth checking again.' : '';
  const s = lastStory(ctx);
  // A check-up that no longer lines up with the research (or research not loaded): only its date is known.
  if (!s) return { tone: 'none', text: `You last checked the story ${when}.${stale}` };
  if (s.tone === 'good') return { tone: 'good', text: `Your check-up ${when} said the story still holds.${stale}` };
  if (s.tone === 'ok') return { tone: 'ok', text: `Your check-up ${when}: the story mostly holds, with a few things to find out.${stale}` };
  return { tone: 'bad', text: `Your check-up ${when} found broken parts of the story — that’s a real reason to look closer.${stale}` };
}

/** The guidance for one reason, filled in with this holding's own story. */
export function sellGuide(reason: SellReason, ctx: SellContext, now = Date.now()): SellGuide {
  const road: GuideLink = { label: 'See the bumpy road', hint: 'How often big winners fell 50% on the way', to: { name: 'simulate', focus: ['road'] } };
  const lesson: GuideLink = { label: 'Lesson: holding through the drops', hint: '3 min · when to actually sell', to: { name: 'lesson', id: 'holding-and-selling' } };
  const research: GuideLink = { label: 'Re-read the research', hint: 'What the company does and what could go wrong', to: { name: 'report', id: ctx.reportId } };
  const line = storyLine(ctx, now);

  switch (reason) {
    case 'price-drop':
      return {
        leaning: 'hold',
        title: 'A lower price alone isn’t a reason to sell',
        body: 'Many of the biggest winners fell by half or more on the way up — some several times. People who sold in those drops missed the rest. What matters is whether the business changed, not the price.',
        questions: [
          'Has anything on the “Rethink if this happens” list actually happened?',
          'If you didn’t own it, would you buy it today at this lower price?',
          'Are you selling because of a fact, or to make the bad feeling stop?',
        ],
        storyLine: line, offerStoryCheck: true, extra: null, links: [road, lesson],
      };
    case 'big-gain':
      return {
        leaning: 'hold',
        title: 'Selling winners early is how 100-baggers are missed',
        body: 'To go up 100×, a stock first goes 2×, then 5×, then 10× — and each of those moments feels like “take the money and run”. The method: keep a winner while its story holds, even when it feels expensive.',
        questions: [
          'Is the business still growing the way it was when you bought it?',
          'Is the price now far ahead of what the company earns? (Numbers → Price you pay)',
          'If it doubled again from here, how would you feel about selling today?',
        ],
        storyLine: line, offerStoryCheck: true, extra: null,
        links: [{ label: 'Check the price you pay', hint: 'Is it now priced for perfection?', to: { name: 'report', id: ctx.reportId, tab: 'numbers' } }, lesson],
      };
    case 'story-broke':
      return {
        leaning: 'sell-ok',
        title: 'A broken story is the best reason to sell',
        body: 'The method says hold through drops — but not through a broken story. If the reason you bought it is gone, selling is sticking to the plan, even at a loss. If it’s a bump that can be fixed, you can wait for the next results.',
        questions: [
          'Is it a lasting change (a lost big customer, a bad boss, a rival winning) or a one-off?',
          'Is the reason you wrote down when you bought it still true?',
        ],
        // The tick list below is the sharp version of the story check for this reason.
        storyLine: line, offerStoryCheck: false, extra: 'changed', links: [research],
      };
    case 'better-idea':
      return {
        leaning: 'depends',
        title: 'Only swap for something clearly better',
        body: 'Every swap restarts the clock, and great stocks often look dull right before they run. Swap when the new idea is clearly stronger — not just newer or more exciting.',
        questions: [
          'Side by side, is the new one clearly better on growth, cash and owners?',
          'Has anything gone wrong with this one, or does the new one just feel fresher?',
        ],
        // The screen adds the "which stock?" picker and the Compare link for the pair (see swapCompareLink).
        storyLine: line, offerStoryCheck: false, extra: 'swap', links: [],
      };
    case 'need-money':
      return {
        leaning: 'sell-ok',
        title: 'Needing the money is a fair reason',
        body: 'Money you’ll need in the next few years doesn’t belong in small, bumpy stocks — they can be down 50% exactly when you need them. Selling to cover a real need isn’t a mistake. And it doesn’t have to be all or nothing: selling only what you need lets the rest keep working.',
        questions: [
          'How much do you actually need — all of it, or a part?',
          'Is there money elsewhere (savings, an emergency fund) that’s meant for this?',
          'When do you need it? Money for the next few years is safer out of small stocks.',
        ],
        storyLine: null, offerStoryCheck: false, extra: null, links: [],
      };
    case 'unsure':
      return {
        leaning: 'depends',
        title: 'Turn the worry into a fact first',
        body: 'A vague “not sure anymore” is very often the price talking. Check the story: if nothing broke, the worry usually fades. If something did, you’ll know exactly why you’re selling.',
        questions: [
          'Can you name one thing about the company that changed?',
          'Did the worry start after a price drop or a scary headline?',
        ],
        storyLine: line, offerStoryCheck: true, extra: null, links: [research, lesson],
      };
    case 'mistake':
      return {
        leaning: 'sell-ok',
        title: 'Take it out',
        body: 'No check needed — it frees the slot and keeps the stock on your watchlist.',
        questions: [], storyLine: null, offerStoryCheck: false, extra: null, links: [],
      };
  }
}

/** Steps of the flow: why → think it through → your call. "Added by mistake" skips the middle. */
export function sellSteps(reason: SellReason | null): ('why' | 'think' | 'decide')[] {
  return reason === 'mistake' ? ['why', 'decide'] : ['why', 'think', 'decide'];
}

/**
 * The note kept with the stock on your watchlist when you sell:
 * "Sold — <reason>: <what exactly>. <your words>". `detail` is what M3's sharper steps add
 * (which "rethink if" items happened, or the stock you're swapping to).
 */
export function soldNote(reason: SellReason, words: string, max = 300, detail = ''): string {
  const r = findReason(reason)!;
  const lead = reason === 'mistake' ? 'Removed — added by mistake' : `Sold — ${lower(r.label)}`;
  const d = reason === 'mistake' ? '' : detail.trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '');
  const base = d ? `${lead}: ${d}` : lead;
  const extra = words.trim().replace(/\s+/g, ' ');
  const out = extra ? `${base}. ${extra}` : `${base}.`;
  return out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out;
}

/** Names of the steps, for the progress bar ("Step 2 of 3: think it through"). */
export const STEP_NAME: Record<'why' | 'think' | 'decide', string> = { why: 'your reason', think: 'think it through', decide: 'your call' };

export interface RecapRow { label: string; value: string; tone?: 'good' | 'ok' | 'bad' }

/**
 * A short recap on the "your call" step, so the decision is made with what you just looked at
 * in view (recognition, not recall): your reason, how the method sees it, and what you found.
 */
export function sellRecap(reason: SellReason, found: { ticked: number; changedOther: boolean; other: string | null; listLen?: number }): RecapRow[] {
  if (reason === 'mistake') return [];
  const g = sellGuide(reason, { reportId: '', addedAt: new Date().toISOString(), keepLen: 0, rethinkLen: 0 });
  const rows: RecapRow[] = [
    { label: 'Your reason', value: findReason(reason)!.label },
    { label: 'How the method sees it', value: LEANING_LABEL[g.leaning], tone: g.leaning === 'hold' ? 'good' : g.leaning === 'depends' ? 'ok' : undefined },
  ];
  // No "rethink if" list to tick (research not loaded): nothing was asked, so nothing to recap.
  if (reason === 'story-broke' && (found.ticked > 0 || found.changedOther || found.listLen !== 0)) {
    const t = found.ticked;
    const value = t > 0 ? (t === 1 ? '1 thing on its “rethink if” list' : `${t} things on its “rethink if” list`)
      : found.changedOther ? 'Something not on the research’s list' : 'Nothing ticked yet';
    rows.push({ label: 'What happened', value, tone: t > 0 ? 'bad' : found.changedOther ? 'ok' : undefined });
  }
  if (reason === 'better-idea') rows.push({ label: 'Instead', value: found.other ?? 'No stock picked yet' });
  return rows;
}

/**
 * Arrow-key movement inside a radio group (WAI-ARIA radio pattern): Down/Right next, Up/Left previous,
 * wrapping; Home/End jump. Returns null for keys the group doesn't handle.
 */
export function radioMove(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  const i = index < 0 ? -1 : index;
  switch (key) {
    case 'ArrowDown': case 'ArrowRight': return (i + 1) % count;
    case 'ArrowUp': case 'ArrowLeft': return i <= 0 ? count - 1 : i - 1;
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return null;
  }
}

/* ---------- Sharper per reason (M3) ---------- */

/** "Something changed": which of the research's "rethink if" items you ticked, or something not on the list. */
export interface ChangedPick { ticked: number[]; other: boolean }
export const NO_CHANGE: ChangedPick = { ticked: [], other: false };

export interface ChangedView { tone: 'bad' | 'ok'; title: string; body: string }

/**
 * What your ticks add up to. A "rethink if" item happening is the method's own sell signal;
 * something off the list is worth weighing against why you bought it. Null until you tick something.
 */
export function changedVerdict(pick: ChangedPick, total: number): ChangedView | null {
  const n = pick.ticked.filter((i) => i >= 0 && i < total).length;
  if (n > 0) {
    return {
      tone: 'bad',
      title: n === 1 ? 'That’s on your “rethink if” list' : `${n} things on your “rethink if” list happened`,
      body: 'When you bought it, the research named this as the kind of change that breaks the story. Selling now is sticking to the plan — even at a loss. If it could be a one-off, it’s also fair to wait for the next results.',
    };
  }
  if (pick.other) {
    return {
      tone: 'ok',
      title: 'It’s not on the research’s list',
      body: 'That doesn’t make it small. Ask whether it breaks the reason you bought it. A lasting change (a lost big customer, a bad boss, a rival winning) is a real reason; a one-off bump usually isn’t.',
    };
  }
  return null;
}

/** "Rethink list: growth stays under 15%; a big rival copies it" — for the sold note. */
export function changedDetail(pick: ChangedPick, items: string[]): string {
  const picked = pick.ticked.filter((i) => i >= 0 && i < items.length).sort((a, b) => a - b).map((i) => lower(items[i]!.replace(/[.\s]+$/, '')));
  if (pick.other) picked.push('something not on the research’s list');
  return picked.join('; ');
}

export const toggleTick = (pick: ChangedPick, i: number): ChangedPick =>
  ({ ...pick, ticked: pick.ticked.includes(i) ? pick.ticked.filter((x) => x !== i) : [...pick.ticked, i].sort((a, b) => a - b) });

/** The Compare link for "a better idea": side by side once you've picked the other stock. */
export function swapCompareLink(reportId: string, other: { id: string; ticker: string } | null, ticker: string): GuideLink {
  return other
    ? { label: `Compare ${ticker} and ${other.ticker}`, hint: 'Growth, cash, owners and price side by side', to: { name: 'compare', a: reportId, b: other.id } }
    : { label: 'Compare them side by side', hint: 'Pick the other stock above first — or choose it there', to: { name: 'compare', a: reportId } };
}

/** "Need the money": selling part is a real third choice — the stock stays in your 10. */
export const canSellPart = (reason: SellReason | null) => reason === 'need-money';

/* ---------- Coming back to an unfinished check ---------- */

/**
 * The flow's answers, kept for a short while so a trip to Compare, a lesson or the bumpy road
 * brings you back to the same step instead of starting over.
 */
export interface SellDraft {
  reportId: string;
  reason: SellReason;
  step: number;
  choice: 'keep' | 'sell' | 'part' | null;
  words: string;
  changed: ChangedPick;
  other: { id: string; ticker: string } | null;
  at: number;
}
export const DRAFT_TTL = 30 * 60e3;

/** Validates a stored draft for this holding; anything stale, foreign or malformed is ignored. */
export function readDraft(raw: string | null, reportId: string, now = Date.now()): SellDraft | null {
  if (!raw) return null;
  let d: Partial<SellDraft>;
  try { d = JSON.parse(raw) as Partial<SellDraft>; } catch { return null; }
  if (!d || d.reportId !== reportId || typeof d.at !== 'number' || now - d.at > DRAFT_TTL || now < d.at - 60e3) return null;
  if (!d.reason || !isReason(d.reason)) return null;
  const steps = sellSteps(d.reason).length;
  const step = Number.isInteger(d.step) ? Math.min(Math.max(d.step!, 0), steps - 1) : 0;
  const choice = d.choice === 'keep' || d.choice === 'sell' || (d.choice === 'part' && canSellPart(d.reason)) ? d.choice : null;
  const ticked = Array.isArray(d.changed?.ticked) ? d.changed!.ticked.filter((i) => Number.isInteger(i) && i >= 0 && i < 20) : [];
  const other = d.other && typeof d.other.id === 'string' && typeof d.other.ticker === 'string' ? { id: d.other.id, ticker: d.other.ticker } : null;
  return {
    reportId, reason: d.reason, step, choice, words: typeof d.words === 'string' ? d.words.slice(0, 240) : '',
    changed: { ticked, other: !!d.changed?.other }, other, at: d.at,
  };
}

/** You started a check on a stock that has left this slot since (swapped out from Compare): the saved check isn't about what's here now. */
export function slotMovedOn(raw: string | null, reportId: string, now = Date.now()): boolean {
  if (!raw) return false;
  try {
    const d = JSON.parse(raw) as Partial<SellDraft> | null;
    return typeof d?.reportId === 'string' && d.reportId !== reportId && !!readDraft(raw, d.reportId, now);
  } catch { return false; }
}

/* ---------- Remembering the call (M2) ---------- */

export const MAX_KEPT = 10;
const isReason = (id: string): id is SellReason => SELL_REASONS.some((r) => r.id === id);
/** Lower-cases the first letter for mid-sentence use — but never the word “I” (“I need the money”). */
const lower = (s: string) => (/^I[\s’']/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** "the price dropped a lot" — a stored reason id in a sentence; unknown ids read as a plain "a reason". */
export const reasonWords = (id: string) => (isReason(id) ? lower(findReason(id)!.label) : 'another reason');

/** Add a "kept it" moment; keeps the newest {@link MAX_KEPT}, oldest first. "Added by mistake" is never a moment. */
export function addKept(list: KeptMoment[] | undefined, m: KeptMoment, max = MAX_KEPT): KeptMoment[] {
  const all = [...(list ?? []), m].filter((k) => k.reason !== 'mistake').sort((a, b) => a.at.localeCompare(b.at));
  return all.slice(-max);
}

const dayWord = (iso: string, now: number) => {
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  return `on ${shortDate(iso)}`;
};

export interface KeptView { when: string; text: string; part: boolean }

/** Newest first: "On 3 Dec" · "The price dropped a lot" (the screen adds "Kept"). */
export function keptList(list: KeptMoment[] | undefined, now = Date.now()): KeptView[] {
  return [...(list ?? [])].sort((a, b) => b.at.localeCompare(a.at)).map((k) => {
    const when = dayWord(k.at, now).replace(/^on /, '');
    const text = k.part ? 'Needed money — sold only part' : isReason(k.reason) ? findReason(k.reason)!.label : 'Thought about selling';
    return { when: when.charAt(0).toUpperCase() + when.slice(1), text, part: !!k.part };
  });
}

/** One calm line for the holding: how often you've been here before and held on. */
export function keptSummary(list: KeptMoment[] | undefined): string | null {
  const n = list?.length ?? 0;
  if (!n) return null;
  const drops = list!.filter((k) => k.reason === 'price-drop').length;
  const times = n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
  const base = `You thought about selling ${times} and kept it${n > 1 ? ' each time' : ''}.`;
  return drops ? `${base} Holding through drops is how the method catches the big winners — as long as the story holds.` : base;
}

/** On the first step of the sell check: a reminder of the last time you were here. */
export function lastKeptLine(list: KeptMoment[] | undefined, now = Date.now()): string | null {
  const last = [...(list ?? [])].sort((a, b) => b.at.localeCompare(a.at))[0];
  if (!last) return null;
  if (last.part) return `You were here ${dayWord(last.at, now)} too (${reasonWords(last.reason)}) and sold only part.`;
  return `You were here ${dayWord(last.at, now)} too (${reasonWords(last.reason)}) and kept it.`;
}

/**
 * What gets stored when a holding leaves your 10 (sold, or swapped for another stock) — null for "added by mistake"
 * (that isn't a sell). It takes the holding's history along: the slot is about to be emptied or overwritten.
 * Never holds an undefined field (Firestore refuses those).
 */
export function soldRecord(
  reason: SellReason, h: Pick<Holding, 'addedAt' | 'note' | 'storyCheck' | 'kept' | 'before'>,
  opts: { why?: string; swappedFor?: string } = {}, now = Date.now(),
): SoldRecord | null {
  if (reason === 'mistake') return null;
  const why = opts.why?.trim();
  return {
    at: new Date(now).toISOString(), addedAt: h.addedAt, reason, note: h.note?.trim() ?? '',
    ...(why ? { why } : {}),
    ...(h.storyCheck ? { storyCheck: h.storyCheck } : {}),
    ...(h.kept?.length ? { kept: h.kept } : {}),
    ...withBefore(h.before),
    ...(opts.swappedFor ? { swappedFor: opts.swappedFor } : {}),
  };
}

/** A stored sale, read defensively: without its dates and reason it's no sale; a broken extra is dropped, not fatal. */
export function readSold(raw: unknown): SoldRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const s = raw as Partial<Record<keyof SoldRecord, unknown>>;
  if (typeof s.at !== 'string' || typeof s.addedAt !== 'string' || typeof s.reason !== 'string') return undefined;
  const check = s.storyCheck as Partial<StoryCheck> | undefined;
  const kept = Array.isArray(s.kept) ? (s.kept as (Partial<KeptMoment> | null)[]).filter((k): k is KeptMoment => typeof k?.at === 'string' && typeof k.reason === 'string') : [];
  return {
    at: s.at, addedAt: s.addedAt, reason: s.reason,
    ...(typeof s.why === 'string' && s.why ? { why: s.why } : {}),
    ...(typeof s.note === 'string' ? { note: s.note } : {}),
    ...(check && typeof check.at === 'string' && Array.isArray(check.keep) && Array.isArray(check.rethink) ? { storyCheck: check as StoryCheck } : {}),
    ...(kept.length ? { kept } : {}),
    ...withBefore(s.before),
    ...(typeof s.swappedFor === 'string' && s.swappedFor ? { swappedFor: s.swappedFor } : {}),
  };
}

/** Stored earlier sales; an unreadable one is skipped, never fatal. Undefined when there are none. */
export function readEarlier(raw: unknown): SoldRecord[] | undefined {
  const all = Array.isArray(raw) ? raw.map(readSold).filter((s): s is SoldRecord => !!s) : [];
  return all.length ? all : undefined;
}

/** Every time you sold it, oldest first: the ones before you bought it back, then the latest. */
export function pastSales(r: { sold?: SoldRecord; earlier?: SoldRecord[] }): SoldRecord[] {
  const byDate = new Map([...(r.earlier ?? []), ...(r.sold ? [r.sold] : [])].map((s) => [s.at, s]));
  return [...byDate.values()].sort((a, b) => a.at.localeCompare(b.at));
}

/** Buying it back: the latest sale joins the earlier ones, so the new holding starts clean and nothing is lost. */
export function onBuyBack(r: { sold?: SoldRecord; earlier?: SoldRecord[] }): { sold: undefined; earlier: SoldRecord[] | undefined } {
  const all = pastSales(r);
  return { sold: undefined, earlier: all.length ? all : undefined };
}

/** The question worth answering before buying back, given why you sold. */
function buyBackAsk(reason: string): string {
  switch (reason) {
    case 'story-broke': return 'Has that been fixed? The research and its risks say where things stand now.';
    case 'price-drop':
    case 'big-gain': return 'That was about the price. What do you know about the company now that you didn’t then?';
    case 'better-idea': return 'Is this really the stronger idea now, or just the one on your mind today?';
    case 'need-money': return 'Is this money you won’t need for years this time?';
    default: return 'What are you surer about now?';
  }
}

export interface OwnedBefore {
  /** "You sold it on Dec 3, after 5 months." */
  line: string;
  /** Why you sold, in the words saved then. */
  why: { label: string; text: string } | null;
  /** One question to answer before buying it back. */
  ask: string;
}

/** Adding a stock you once sold: when it left and why, so you can check whether that reason is gone. Null the first time. */
export function ownedBefore(r: { sold?: SoldRecord; earlier?: SoldRecord[]; decisionNote?: string }, now = Date.now()): OwnedBefore | null {
  const all = pastSales(r);
  const last = all[all.length - 1];
  if (!last) return null;
  const times = all.length === 1 ? '' : `You’ve sold it ${all.length === 2 ? 'twice' : `${all.length} times`} before. `;
  const line = soldLine(last, now);
  // The note on the call is the sale's own only until a newer call replaces it; a sale's note always starts like one.
  const note = r.sold?.at === last.at && r.decisionNote?.startsWith('Sold — ') ? r.decisionNote : undefined;
  return { line: `${times}${line}.`, why: saleWhy(last, note), ask: buyBackAsk(last.reason) };
}

/**
 * Why a stock left your 10, as saved then. Older sales kept their words only as the note on the call (`callNote`: pass
 * it only while that call is still the sale). With neither, the reason you picked still says something.
 */
export function saleWhy(s: SoldRecord, callNote?: string): { label: string; text: string } | null {
  const saved = s.why?.trim() || callNote?.trim() || '';
  if (s.swappedFor) {
    const text = swapWhy(saved, s.swappedFor);
    return text ? { label: 'Why you swapped', text } : null;
  }
  if (saved) return { label: 'Why you sold', text: soldReasonText(saved) };
  return isReason(s.reason) ? { label: 'Why you sold', text: `${findReason(s.reason)!.label}.` } : null;
}

/** "Sold after 5 months" — short, for lists. */
export function soldShort(s: SoldRecord): string {
  const held = heldFor(s.addedAt, new Date(s.at).getTime());
  return held === 'today' ? 'Sold the day you bought it' : `Sold after ${held}`;
}

/** "You sold it on 3 Dec, after 5 months — the price dropped a lot." For the report. */
export function soldLine(s: SoldRecord, now = Date.now()): string {
  const held = heldFor(s.addedAt, new Date(s.at).getTime());
  const after = held === 'today' ? 'the same day you bought it' : `after ${held}`;
  return `${s.swappedFor ? `You swapped it for ${s.swappedFor}` : 'You sold it'} ${dayWord(s.at, now)}, ${after}`;
}

/** The stored "Sold — <reason>. <words>" note without its "Sold — " lead, for places that already say "sold". */
export function soldReasonText(note: string): string {
  const rest = note.replace(/^Sold — /, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** Just the reason from a swap note ("It looked stronger."), where the swap itself is already said; '' if none was given. */
export function swapWhy(note: string, next: string): string {
  const lead = `Sold — swapped for ${next}`;
  if (!note.startsWith(lead)) return note;
  const rest = note.slice(lead.length).replace(/^[:.]\s*/, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** Your saved words with the right label: after a sale you may have passed or watched again for a new reason. */
export function callReason(r: { decisionNote?: string; sold?: SoldRecord }): { label: 'Why you sold' | 'Your reason'; text: string } | null {
  if (!r.decisionNote) return null;
  return r.sold && r.decisionNote.startsWith('Sold — ')
    ? { label: 'Why you sold', text: soldReasonText(r.decisionNote) }
    : { label: 'Your reason', text: r.decisionNote };
}
