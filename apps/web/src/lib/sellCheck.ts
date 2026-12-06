import type { KeptMoment, SoldRecord, StoryCheck } from '@hb/shared';
import type { Route } from '../app/routes.ts';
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
        body: 'Almost every 100-bagger fell by half at least once on the way — some several times. People who sold in those drops missed the rest. What matters is whether the business changed, not the price.',
        questions: [
          'Has anything on the “Rethink if this happens” list actually happened?',
          'If you didn’t own it, would you buy it today at this lower price?',
          'Are you selling because of a fact, or to make the bad feeling stop?',
        ],
        storyLine: line, offerStoryCheck: true, links: [road, lesson],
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
        storyLine: line, offerStoryCheck: true,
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
        storyLine: line, offerStoryCheck: true, links: [research],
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
        storyLine: line, offerStoryCheck: false,
        links: [{ label: 'Compare them side by side', hint: 'Pick the other stock on the next screen', to: { name: 'compare', a: ctx.reportId } }],
      };
    case 'need-money':
      return {
        leaning: 'sell-ok',
        title: 'Needing the money is a fair reason',
        body: 'Money you’ll need in the next few years doesn’t belong in small, bumpy stocks — they can be down 50% exactly when you need them. Selling to cover a real need isn’t a mistake.',
        questions: [
          'Do you need all of it, or could you sell just part in your broker app?',
          'Is there money elsewhere (savings, an emergency fund) that’s meant for this?',
        ],
        storyLine: null, offerStoryCheck: false, links: [],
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
        storyLine: line, offerStoryCheck: true, links: [research, lesson],
      };
    case 'mistake':
      return {
        leaning: 'sell-ok',
        title: 'Take it out',
        body: 'No check needed — it frees the slot and keeps the stock on your watchlist.',
        questions: [], storyLine: null, offerStoryCheck: false, links: [],
      };
  }
}

/** Steps of the flow: why → think it through → your call. "Added by mistake" skips the middle. */
export function sellSteps(reason: SellReason | null): ('why' | 'think' | 'decide')[] {
  return reason === 'mistake' ? ['why', 'decide'] : ['why', 'think', 'decide'];
}

/** The note kept with the stock on your watchlist when you sell: "Sold: <reason>. <your words>". */
export function soldNote(reason: SellReason, words: string, max = 300): string {
  const r = findReason(reason)!;
  const base = reason === 'mistake' ? 'Removed — added by mistake' : `Sold — ${r.label.charAt(0).toLowerCase()}${r.label.slice(1)}`;
  const extra = words.trim().replace(/\s+/g, ' ');
  const out = extra ? `${base}. ${extra}` : `${base}.`;
  return out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out;
}

/* ---------- Remembering the call (M2) ---------- */

export const MAX_KEPT = 10;
const isReason = (id: string): id is SellReason => SELL_REASONS.some((r) => r.id === id);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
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

export interface KeptView { when: string; text: string }

/** Newest first: "On 3 Dec" · "The price dropped a lot" (the screen adds "Kept"). */
export function keptList(list: KeptMoment[] | undefined, now = Date.now()): KeptView[] {
  return [...(list ?? [])].sort((a, b) => b.at.localeCompare(a.at)).map((k) => {
    const when = dayWord(k.at, now).replace(/^on /, '');
    return { when: when.charAt(0).toUpperCase() + when.slice(1), text: isReason(k.reason) ? findReason(k.reason)!.label : 'Thought about selling' };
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
  return `You were here ${dayWord(last.at, now)} too (${reasonWords(last.reason)}) and kept it.`;
}

/** What gets stored when you sell — null for "added by mistake" (that isn't a sell). */
export function soldRecord(reason: SellReason, addedAt: string, now = Date.now()): SoldRecord | null {
  return reason === 'mistake' ? null : { at: new Date(now).toISOString(), addedAt, reason };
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
  return `You sold it ${dayWord(s.at, now)}, ${after}`;
}

/** The stored "Sold — <reason>. <words>" note without its "Sold — " lead, for places that already say "sold". */
export function soldReasonText(note: string): string {
  const rest = note.replace(/^Sold — /, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}
