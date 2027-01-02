import { PORTFOLIO_SIZE, type Holding, type Report } from '@hb/shared';
import type { Side } from './compare.ts';
import { fitBand } from './fitExplain.ts';
import { callReason, swapWhy } from './sellCheck.ts';

/**
 * The end of a comparison: where each company stands with you, and the step that fits. It only ever leads with a step
 * the research backs (a good fit, clearly apart); otherwise it says that leaving things as they are is fine.
 * Pure logic; WhatNow renders it.
 */

export type Stand = 'own' | 'dig' | 'watch' | 'passed' | 'sold' | 'open';
type Mine = Pick<Report, 'id' | 'ticker' | 'fitScore' | 'status' | 'decisionNote' | 'sold'>;
type Held = Pick<Holding, 'reportId' | 'slot'>;

export const STAND_LABEL: Record<Stand, string> = {
  own: 'In your 10', dig: 'Claude is digging', watch: 'On your watchlist', passed: 'You passed', sold: 'You sold it', open: 'No call yet',
};

/** What you hold decides first: it's the one list that can't be out of date about your 10. */
export function standOf(r: Mine, held: readonly Held[]): Stand {
  if (held.some((h) => h.reportId === r.id)) return 'own';
  if (r.status === 'researching') return 'dig';
  if (r.sold) return 'sold';
  if (r.status === 'watchlist') return 'watch';
  return r.status === 'passed' ? 'passed' : 'open';
}

export type NextAction =
  /** `out`: this holding leaves for it. */
  | { kind: 'add'; side: Side; out?: string }
  | { kind: 'watch' | 'pass'; side: Side }
  /** Go through the holding's story, or the calm check before selling it. */
  | { kind: 'story' | 'sell'; side: Side; slot: number };
export type NextStep = NextAction & { label: string; hint: string };

export interface WhatNext {
  title: string;
  why: string;
  /** The step that fits best, when one does. */
  lead: NextStep | null;
  more: NextStep[];
  /** What you wrote when you made your call on a stock you don't own. */
  notes: { side: Side; label: string; text: string }[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
/** Closer than this and the 100× fit doesn't settle it (the same line the swap sheet draws). */
const CLEAR = 1;
const slots = (n: number) => `${n} free slot${n === 1 ? '' : 's'}`;

export function whatNext(a: Mine, b: Mine, held: readonly Held[]): WhatNext {
  const r: Record<Side, Mine> = { a, b };
  const stand: Record<Side, Stand> = { a: standOf(a, held), b: standOf(b, held) };
  const free = Math.max(0, PORTFOLIO_SIZE - held.length);
  const t = (s: Side) => r[s].ticker;
  const slot = (s: Side) => held.find((h) => h.reportId === r[s].id)!.slot;
  /** Still yours to decide, and you haven't already said no. */
  const fresh = (s: Side) => stand[s] === 'open' || stand[s] === 'watch';
  const good = (s: Side) => fitBand(r[s].fitScore).tone === 'good';
  /** A step in green only while you haven't made a call: once you're watching, you're waiting for something. */
  const ifUndecided = (s: Side, step: NextStep): { lead: NextStep | null; more: NextStep[] } => (stand[s] === 'open' ? { lead: step, more: [watch(s)] } : { lead: null, more: [step] });

  const add = (s: Side): NextStep => ({
    kind: 'add', side: s, label: `Add ${t(s)} to your 10`, hint: free ? `You have ${slots(free)}` : 'Your 10 is full, so you choose which one leaves',
  });
  const swap = (s: Side, out: Side): NextStep => ({
    kind: 'add', side: s, out: r[out].id, label: `Swap ${t(out)} for ${t(s)}`, hint: `${t(out)} goes to your watchlist`,
  });
  const watch = (s: Side): NextStep => ({ kind: 'watch', side: s, label: `Watch ${t(s)}`, hint: 'Say what you’re waiting for' });
  const pass = (s: Side): NextStep => ({ kind: 'pass', side: s, label: `Pass on ${t(s)}`, hint: 'You can change your mind' });
  const story = (s: Side): NextStep => ({ kind: 'story', side: s, slot: slot(s), label: `Check ${t(s)}’s story`, hint: 'Is the reason you bought it still true?' });
  const sell = (s: Side): NextStep => ({ kind: 'sell', side: s, slot: slot(s), label: `Thinking of selling ${t(s)}?`, hint: 'A calm check first' });
  const ifOpen = (s: Side, step: (s: Side) => NextStep) => (stand[s] === 'open' ? [step(s)] : []);

  const notes = (['a', 'b'] as const).flatMap((side) => {
    const said = stand[side] === 'own' ? null : callReason(r[side]);
    return said ? [{ side, label: `${said.label} · ${t(side)}`, text: said.text }] : [];
  });
  const done = (title: string, why: string, lead: NextStep | null, more: NextStep[]): WhatNext => ({ title, why, lead, more, notes });

  const owned = (['a', 'b'] as const).filter((s) => stand[s] === 'own');

  if (owned.length === 2) {
    return done('You own both', 'There’s nothing to choose between. A lower score alone isn’t a reason to sell; a story that stopped being true is.', null, [story('a'), story('b')]);
  }

  if (owned.length === 1) {
    const mine = owned[0]!;
    const other: Side = mine === 'a' ? 'b' : 'a';
    const gap = r1(r1(r[other].fitScore) - r1(r[mine].fitScore));

    if (r[other].sold?.swappedFor === t(mine) && stand[other] === 'sold') {
      const text = swapWhy(r[other].decisionNote ?? '', t(mine));
      return {
        ...done(`You swapped ${t(other)} for ${t(mine)}`, `Your reasons and check-ups for ${t(other)} stay in its research, and you can buy it back from there.`, null, []),
        notes: text ? [{ side: other, label: 'Why you swapped', text }] : [],
      };
    }
    if (fresh(other) && good(other) && free) {
      const s = ifUndecided(other, add(other));
      return done('You don’t have to choose', `${t(mine)} is in your 10 and you have ${slots(free)}, so ${t(other)} could join without ${t(mine)} leaving.`, s.lead, [...s.more, swap(other, mine)]);
    }
    if (fresh(other) && good(other) && gap >= CLEAR) {
      const s = ifUndecided(other, swap(other, mine));
      return done(`${t(other)} is the closer fit`, `Your 10 is full, so it would take a stock’s place. A higher score alone isn’t a reason to let ${t(mine)} go: check its story too.`, s.lead, [...s.more, sell(mine)]);
    }
    const title = gap <= -CLEAR ? `${t(mine)} is the closer fit, and you own it`
      : gap < CLEAR ? 'Too close to be worth a swap'
      : good(other) ? `${t(other)} is the closer fit` : `${t(other)} fits better, but only in part`;
    return done(title, `${already(stand[other], t(other))}Leaving your 10 as it is is a fine answer.`,
      stand[other] === 'open' ? watch(other) : null, [free ? add(other) : swap(other, mine), ...(fresh(other) ? [pass(other)] : [])]);
  }

  const gap = r1(r1(a.fitScore) - r1(b.fitScore));
  const room = free ? `You have ${slots(free)} in your 10.` : 'Your 10 is full, so adding one means another leaves.';
  if (Math.abs(gap) < CLEAR) {
    return done('Too close to settle on the score', `You don’t own either. Read what could go wrong with each: that often decides it. ${room}`, null,
      [add('a'), add('b'), ...ifOpen('a', watch), ...ifOpen('b', watch)]);
  }
  const top: Side = gap > 0 ? 'a' : 'b';
  const low: Side = top === 'a' ? 'b' : 'a';
  const rest = [...ifOpen(low, watch), ...(fresh(low) ? [pass(low)] : [])];
  if (fresh(top) && good(top)) {
    const s = ifUndecided(top, add(top));
    return done(`${t(top)} is the closer fit`, `You don’t own either. ${room}`, s.lead, [...s.more, ...rest]);
  }
  return done(`${t(top)} is the closer fit${good(top) ? '' : ', but only in part'}`, `You don’t own either. ${already(stand[top], t(top))}Waiting is a fine answer.`,
    stand[top] === 'open' ? watch(top) : null, [add(top), ...rest]);
}

/** Why a step isn't pushed: you've already made up your mind, or Claude is still working on it. */
function already(s: Stand, ticker: string): string {
  return s === 'passed' ? `You already passed on ${ticker}. `
    : s === 'sold' ? `You’ve owned ${ticker} before and sold it. `
    : s === 'dig' ? `Claude is digging deeper into ${ticker}, so you can wait for that. `
    : s === 'watch' ? `You’re already watching ${ticker}. ` : '';
}
