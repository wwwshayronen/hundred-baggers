import type { StoryAnswer, StoryCheck } from '@hb/shared';

/**
 * "Is the story still true?" — a check-up every few months of each holding against
 * the research's "needs to keep happening" and "rethink if" lists. Pure logic; the
 * holding sheet and the My 10 screen render it.
 */

/** How often to look again: roughly once a quarter, when companies report results. */
export const CHECK_EVERY_DAYS = 90;

const DAY = 864e5;

export interface CheckTiming {
  /** True when it's time to look again (never checked and held 90+ days, or last check 90+ days ago). */
  due: boolean;
  /** Last check-up date, or null if never. */
  lastAt: string | null;
  /** Whole days until the next check is due (0 when due). */
  dueInDays: number;
}

export function checkTiming(h: { addedAt: string; storyCheck?: StoryCheck }, now = Date.now()): CheckTiming {
  const lastAt = h.storyCheck?.at ?? null;
  const from = new Date(lastAt ?? h.addedAt).getTime();
  const since = Math.floor((now - from) / DAY);
  const dueInDays = Math.max(0, CHECK_EVERY_DAYS - since);
  return { due: dueInDays === 0, lastAt, dueInDays };
}

/** "in 3 weeks", "in 2 months", "tomorrow". */
export function inWords(days: number): string {
  if (days <= 0) return 'now';
  if (days === 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  if (days < 45) return `in ${Math.round(days / 7)} weeks`;
  const m = Math.round(days / 30.44);
  return `in ${m} month${m > 1 ? 's' : ''}`;
}

/** Answer labels in plain words, per list. */
export const KEEP_LABELS: Record<StoryAnswer, string> = { good: 'Still true', unsure: 'Not sure', bad: 'Not anymore' };
export const RETHINK_LABELS: Record<StoryAnswer, string> = { good: 'Hasn’t happened', unsure: 'Not sure', bad: 'It happened' };

export type Verdict = { tone: 'good' | 'ok' | 'bad'; title: string; body: string };

/**
 * What the answers add up to, in plain words. Never says "sell" outright — a broken
 * part of the story is the moment to re-read your reasons, not a trade signal.
 */
export function verdict(c: Pick<StoryCheck, 'keep' | 'rethink'>): Verdict | null {
  const all = [...c.keep, ...c.rethink];
  if (!all.length) return null;
  const broken = all.filter((a) => a === 'bad').length;
  const unsure = all.filter((a) => a === 'unsure').length;
  if (broken) {
    return {
      tone: 'bad',
      title: `${broken} part${broken > 1 ? 's' : ''} of the story ${broken > 1 ? 'have' : 'has'} broken`,
      body: 'Re-read why you bought it. If the reason you own it is gone, selling can make sense — even at a loss. If it’s a bump, write down why and look again next quarter.',
    };
  }
  if (unsure) {
    return {
      tone: 'ok',
      title: `Story mostly holds — ${unsure} thing${unsure > 1 ? 's' : ''} to find out`,
      body: 'Look at the company’s latest results or news for the parts you’re not sure about. No need to act yet.',
    };
  }
  return {
    tone: 'good',
    title: 'The story still holds',
    body: 'Nothing you bought it for has changed. Ignore the daily price and look again next quarter.',
  };
}

/** Answers from a saved check, lined up with the report's current lists (a changed list starts blank). */
export function startingAnswers(check: StoryCheck | undefined, keepLen: number, rethinkLen: number): { keep: (StoryAnswer | null)[]; rethink: (StoryAnswer | null)[] } {
  const fit = (xs: StoryAnswer[] | undefined, n: number) =>
    xs && xs.length === n ? [...xs] : Array<StoryAnswer | null>(n).fill(null);
  return { keep: fit(check?.keep, keepLen), rethink: fit(check?.rethink, rethinkLen) };
}

/** Holdings due a check-up, longest-waiting first (never-checked counts from when it was bought). */
export function dueHoldings<T extends { addedAt: string; storyCheck?: StoryCheck }>(hs: T[], now = Date.now()): T[] {
  const last = (h: T) => new Date(h.storyCheck?.at ?? h.addedAt).getTime();
  return hs.filter((h) => checkTiming(h, now).due).sort((a, b) => last(a) - last(b));
}
