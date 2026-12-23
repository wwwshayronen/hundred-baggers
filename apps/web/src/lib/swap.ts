import type { Holding } from '@hb/shared';
import { SELL_REASONS, findReason, type SellReason } from './sellCheck.ts';
import { heldFor } from './thesis.ts';

/**
 * Swapping a stock out of your 10 for a new one (the Add sheet's "Replace a stock"). A swap is also a sale, so it
 * keeps the old stock's story and asks why — lightly: one tap, never required. Pure logic; SwapOut renders it.
 */

/** Shown when the chosen slot holds something else by now (changed on another device). */
export const SWAP_MOVED = 'Your 10 changed on another device, so nothing was swapped. Have another look and pick again.';

type Fit = { fitScore: number | null };

/** Weakest 100× fit first. A stock whose research couldn't load has no score: last, never "weakest". */
export function weakestFirst<T extends Fit>(holdings: readonly T[]): T[] {
  return [...holdings].sort((a, b) => (a.fitScore ?? Infinity) - (b.fitScore ?? Infinity) || 0);
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface SwapFit { tone: 'good' | 'ok' | 'bad'; text: string }

/** Does the new stock score higher than the one leaving? Says so plainly when it doesn't. */
export function swapFit(next: { ticker: string; fitScore: number }, old: { ticker: string } & Fit): SwapFit {
  if (old.fitScore === null) return { tone: 'ok', text: `We couldn’t load ${old.ticker}’s research, so there’s no fit score to compare.` };
  const a = r1(old.fitScore);
  const b = r1(next.fitScore);
  const scores = `${b.toFixed(1)} against ${a.toFixed(1)}`;
  if (b < a) return { tone: 'bad', text: `${next.ticker} has the lower 100× fit: ${scores}. You’d be swapping out the stronger case.` };
  if (b - a < 1) return { tone: 'ok', text: `${b === a ? 'Both have the same 100× fit' : `${next.ticker}’s 100× fit is only a little higher`}: ${scores}. Too close to settle it on the score.` };
  return { tone: 'good', text: `${next.ticker} has the higher 100× fit: ${scores}.` };
}

/** The reasons that make sense for a swap, most common first — ids shared with the sell check. */
const SWAP_IDS = ['better-idea', 'story-broke', 'price-drop', 'unsure'] as const satisfies readonly SellReason[];
export type SwapReason = (typeof SWAP_IDS)[number];
export const swapReasons = (next: string): { id: SwapReason; label: string }[] =>
  SWAP_IDS.map((id) => ({ id, label: id === 'better-idea' ? `${next} looks stronger` : id === 'unsure' ? 'I’m not sure about it anymore' : SELL_REASONS.find((r) => r.id === id)!.label }));

/** One honest line back for the reason picked; `check` offers the longer sell check first. */
export function swapHint(id: SwapReason, old: string): { text: string; check: boolean } {
  switch (id) {
    case 'better-idea': return { text: 'A fair reason when it’s clearly stronger, not just newer or more exciting.', check: false };
    case 'story-broke': return { text: 'This is the method’s own reason to let a stock go.', check: false };
    case 'price-drop': return { text: `A lower price alone doesn’t mean ${old}’s story broke. Many big winners fell by half on the way up.`, check: true };
    case 'unsure': return { text: 'A two-minute check of its story often settles it.', check: true };
  }
}

const lower = (s: string) => (/^I[\s’']/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

/** The note kept with the stock that left. Starts like every sale ("Sold — "), so lists read it the same way. */
export function swapNote(next: string, reason: SwapReason | null): string {
  if (!reason) return `Sold — swapped for ${next}.`;
  return `Sold — swapped for ${next}: ${reason === 'better-idea' ? 'it looked stronger' : lower(findReason(reason)!.label)}.`;
}

/** Just the reason from a swap note ("It looked stronger."), where the swap itself is already said; '' if none was given. */
export function swapWhy(note: string, next: string): string {
  const lead = `Sold — swapped for ${next}`;
  if (!note.startsWith(lead)) return note;
  const rest = note.slice(lead.length).replace(/^[:.]\s*/, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** "In your 10 for 6 months · you nearly sold it once" */
export function leavingLine(h: Pick<Holding, 'addedAt' | 'kept'>, now = Date.now()): string {
  const held = heldFor(h.addedAt, now);
  const n = h.kept?.length ?? 0;
  const base = held === 'today' ? 'Added to your 10 today' : `In your 10 for ${held}`;
  return n ? `${base} · you nearly sold it ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`} and kept it` : base;
}
