import type { Route } from '../app/routes.ts';
import type { IconName } from '../ui/Icon.tsx';

/*
 * "For you" on Today — one next step, not a pile of cards.
 *
 * Each feature brings its own personal card to Today (a tip answer, calls to look back on, the money plan, the next
 * lesson, practice). Stacked, they made a beginner choose between five big green buttons. Now the most useful one is
 * shown in full (the lead) and the rest wait underneath as one short list ("Also for you"), in a fixed, explainable
 * order: things Claude did *for you* first, then your own calls, then safety before money, then learning.
 * When you finish or snooze the lead, the next one moves up on its own. Never advice: each row says what's there.
 */

export type FocusKind = 'tip-answer' | 'talk' | 'look-back' | 'plan-recheck' | 'plan-make' | 'lesson' | 'practice';

/** The order things lead in. An answer you asked for is waiting on you; learning can always wait a day. */
export const FOCUS_ORDER: readonly FocusKind[] = ['tip-answer', 'talk', 'look-back', 'plan-recheck', 'plan-make', 'lesson', 'practice'];

/** At most this many rows under the lead — more than that and the list is a pile again (Miller / Hick). */
export const FOCUS_MAX_ROWS = 3;

export interface FocusItem {
  kind: FocusKind;
  /** Short row title — what it is, in plain words. */
  title: string;
  /** One faint line under it: whose it is and how long it takes. */
  sub: string;
  icon: IconName;
  to: Route;
  /**
   * The key of the "Since your last visit" row about the same thing (`t-<tip key>`, `lookback`), if there is one.
   * While that strip lists it, For you leaves it out — Today never shows the same thing twice.
   */
  sinceKey?: string;
  /** "Not now" from the row's ⋯ button — the same snooze the full card uses. Absent when there is nothing to snooze. */
  later?: FocusLater;
}

export interface FocusLater {
  /** Button label — "Not now", or "Not yet" for a check-in. */
  label: string;
  /** What happens, in one faint line: "Hidden for 3 days · the course is always in Learn, at the top". */
  note: string;
  run: () => void;
}

export interface TodayFocus {
  lead: FocusItem | null;
  rest: FocusItem[];
  /** Ready items not listed (beyond FOCUS_MAX_ROWS) — they move up as you go. */
  hidden: number;
}

const rank = (k: FocusKind) => FOCUS_ORDER.indexOf(k);

/**
 * Pick the lead and the short list from whatever is ready today (any order in, one of each kind out).
 * `listedAbove` holds the keys of the rows "Since your last visit" is showing; those are left out here.
 */
export function todayFocus(ready: readonly FocusItem[], listedAbove: ReadonlySet<string> = new Set()): TodayFocus {
  const seen = new Set<FocusKind>();
  const items = [...ready]
    .filter((i) => rank(i.kind) >= 0 && !(i.sinceKey && listedAbove.has(i.sinceKey)))
    .sort((a, b) => rank(a.kind) - rank(b.kind))
    .filter((i) => (seen.has(i.kind) ? false : (seen.add(i.kind), true)));
  const [lead = null, ...others] = items;
  return { lead, rest: others.slice(0, FOCUS_MAX_ROWS), hidden: Math.max(0, others.length - FOCUS_MAX_ROWS) };
}

/** "Also for you" heading — counts what's listed, so it never promises rows you can't see. */
export function alsoLabel(f: Pick<TodayFocus, 'rest' | 'hidden'>): string {
  return f.hidden > 0 ? `Also for you · ${f.rest.length} of ${f.rest.length + f.hidden}` : 'Also for you';
}

/** Why the lead is first, in a few plain words — the order is never a black box. */
export const LEAD_WHY: Record<FocusKind, string> = {
  'tip-answer': 'Claude answered a tip you asked about',
  talk: 'an answer you asked someone for',
  'look-back': 'your own calls come before anything new',
  'plan-recheck': 'a check-in you asked for',
  'plan-make': 'your money limits come first',
  lesson: 'the basics before the practice',
  practice: 'a few questions on this pick',
};

/** "Up first · …" above the lead — only when something else is waiting (alone, it needs no reason). */
export function leadWhy(f: TodayFocus): string | null {
  if (!f.lead || (f.rest.length === 0 && f.hidden === 0)) return null;
  return LEAD_WHY[f.lead.kind];
}
