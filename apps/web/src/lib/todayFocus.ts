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

export type FocusKind = 'tip-answer' | 'look-back' | 'plan-recheck' | 'plan-make' | 'lesson' | 'practice';

/** The order things lead in. An answer you asked for is waiting on you; learning can always wait a day. */
export const FOCUS_ORDER: readonly FocusKind[] = ['tip-answer', 'look-back', 'plan-recheck', 'plan-make', 'lesson', 'practice'];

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
}

export interface TodayFocus {
  lead: FocusItem | null;
  rest: FocusItem[];
  /** Ready items not listed (beyond FOCUS_MAX_ROWS) — they move up as you go. */
  hidden: number;
}

const rank = (k: FocusKind) => FOCUS_ORDER.indexOf(k);

/** Pick the lead and the short list from whatever is ready today (any order in, one of each kind out). */
export function todayFocus(ready: readonly FocusItem[]): TodayFocus {
  const seen = new Set<FocusKind>();
  const items = [...ready]
    .filter((i) => rank(i.kind) >= 0)
    .sort((a, b) => rank(a.kind) - rank(b.kind))
    .filter((i) => (seen.has(i.kind) ? false : (seen.add(i.kind), true)));
  const [lead = null, ...others] = items;
  return { lead, rest: others.slice(0, FOCUS_MAX_ROWS), hidden: Math.max(0, others.length - FOCUS_MAX_ROWS) };
}

/** "Also for you" heading — counts what's listed, so it never promises rows you can't see. */
export function alsoLabel(f: Pick<TodayFocus, 'rest' | 'hidden'>): string {
  return f.hidden > 0 ? `Also for you · ${f.rest.length} of ${f.rest.length + f.hidden}` : 'Also for you';
}
