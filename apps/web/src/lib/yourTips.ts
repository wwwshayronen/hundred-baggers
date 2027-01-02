/**
 * "Your tips" — the companies you asked Claude to look into, waiting or answered.
 * Pure helpers for the list (#/tips), one answer (#/tips/<key>), Today's "Claude answered your tip" card and History.
 */
import { tipAnswerFresh, type TipRequest, type TipVerdict } from '@hb/shared';
import { shortDate } from './deepDives.ts';
import { isLate } from './late.ts';
import type { Tone } from './tipCheck.ts';

type Tip = Pick<TipRequest, 'key' | 'query' | 'askedAt' | 'answer' | 'answeredAt' | 'seenAt'>;

/** Answered, and you haven't opened the answer yet. */
export const isNewAnswer = (t: Pick<TipRequest, 'answer' | 'seenAt'>) => !!t.answer && !t.seenAt;

/** When the answer came: the server's time if we have it, else the research day. */
export const answeredOn = (t: Pick<TipRequest, 'answer' | 'answeredAt'>) => t.answeredAt ?? (t.answer ? `${t.answer.date}T09:00:00` : '');

/** You asked, two days went by, and no answer came. */
export const isLateTip = (t: Pick<TipRequest, 'answer' | 'askedAt'>, now = new Date()) => !t.answer && isLate(t.askedAt, now);

/** New answers first, then late ones, then the ones still on time, then answers you've read — newest first in each group. */
export function orderTips<T extends Tip>(tips: readonly T[], now = new Date()): T[] {
  const group = (t: T) => (isNewAnswer(t) ? 0 : t.answer ? 3 : isLateTip(t, now) ? 1 : 2);
  const when = (t: T) => (t.answer ? answeredOn(t) : t.askedAt);
  return [...tips].sort((a, b) => group(a) - group(b) || when(b).localeCompare(when(a)));
}

/** "1 new answer · 2 waiting", "3 answered", "1 late" — or '' when you haven't asked about anything. */
export function tipsLine(tips: readonly Tip[], now = new Date()): string {
  const fresh = tips.filter(isNewAnswer).length;
  const late = tips.filter((t) => isLateTip(t, now)).length;
  const waiting = tips.filter((t) => !t.answer).length - late;
  const read = tips.length - fresh - waiting - late;
  const parts: string[] = [];
  if (fresh) parts.push(`${fresh} new answer${fresh > 1 ? 's' : ''}`);
  if (late) parts.push(`${late} late`);
  if (waiting) parts.push(`${waiting} waiting`);
  if (read && !fresh) parts.push(`${read} answered`);
  return parts.join(' · ');
}

/** Whole calendar days between two times, on this device's calendar. */
export function daysBetween(fromIso: string, now = new Date()): number {
  const a = new Date(fromIso);
  if (Number.isNaN(a.getTime())) return 0;
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((day(now) - day(a)) / 864e5));
}

const ago = (days: number) => (days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`);

/**
 * What happens after you ask — said before and right after asking. No promise of a time: the daily run answers up to
 * 4 tips, most-asked first, and can miss a day.
 */
export const ASK_TERMS = 'You get full research if it could be a 100-bagger, or a short answer why not. If nothing comes within two days, the app tells you it’s late.';

/** Where a waiting request stands, in plain words. Once it's late it is never described as on its way. */
export function waitingText(t: Pick<TipRequest, 'askedAt'>, now = new Date()): { status: string; detail: string } {
  const days = daysBetween(t.askedAt, now);
  if (days === 0) return { status: 'Asked today', detail: 'On the list for the next daily research.' };
  const status = `Asked ${ago(days)}`;
  return isLate(t.askedAt, now)
    ? { status, detail: 'No answer yet. See what you can check yourself.' }
    : { status, detail: 'On the list for the next daily research.' };
}

/** Said on a late tip: what's known, and that nothing is lost by not waiting. */
export const lateTipText = (t: Pick<TipRequest, 'askedAt'>) =>
  `You asked on ${shortDate(localIso(t.askedAt))} and the daily research hasn’t answered. It’s still on the list, so there’s no need to ask again. If an answer comes, it shows up on Today.`;
const localIso = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** "Answered today", "Answered yesterday", "Answered 3 days ago". */
export const answeredText = (t: Pick<TipRequest, 'answer' | 'answeredAt'>, now = new Date()) => `Answered ${ago(daysBetween(answeredOn(t), now))}`;

/** Colour of a verdict: could fit = good, not a fit = bad, couldn't find = neutral. */
export const VERDICT_TONE: Record<TipVerdict, Tone> = { researched: 'good', 'not-a-fit': 'bad', 'not-found': 'ok' };

/** Short verdict words for a list row or chip. */
export const VERDICT_SHORT: Record<TipVerdict, string> = {
  researched: 'Could fit',
  'not-a-fit': 'Not a fit',
  'not-found': 'Couldn’t find it',
};

/** How to name the company: what Claude found ("ZPHR · Zephyr Hydrogen"), or what you typed. */
export function tipTitle(t: Pick<TipRequest, 'query' | 'answer'>): string {
  const a = t.answer;
  if (a?.ticker && a.name) return `${a.ticker} · ${a.name}`;
  return a?.name ?? a?.ticker ?? t.query;
}

/** The short name for sentences ("Claude answered your tip on Zephyr Hydrogen"). */
export const tipName = (t: Pick<TipRequest, 'query' | 'answer'>) => t.answer?.name ?? t.answer?.ticker ?? t.query;

/** Today's card: the newest answer you haven't opened, and how many more are waiting to be read. */
export function todayTipAnswer<T extends Tip>(tips: readonly T[]): { tip: T; more: number } | null {
  const fresh = orderTips(tips).filter(isNewAnswer);
  return fresh.length ? { tip: fresh[0]!, more: fresh.length - 1 } : null;
}

/**
 * A tip you asked about that matches a search ("zephyr", "ZPHR", "$zphr") — so a History search that finds no
 * research can point at the answer you already have. Needs 2+ characters; ticker exact, or a word of the name.
 */
export function findTip<T extends Pick<TipRequest, 'key' | 'query' | 'answer' | 'previous'>>(search: string, tips: readonly T[]): T | undefined {
  const q = search.trim().replace(/^\$+/, '').toLowerCase();
  if (q.length < 2) return undefined;
  const words = (s: string | undefined) => (s ?? '').toLowerCase();
  return tips.find((t) => words((t.answer ?? t.previous)?.ticker) === q || words(t.key) === q)
    ?? (q.length < 3 ? undefined : tips.find((t) => [t.query, (t.answer ?? t.previous)?.name].some((n) => {
      const name = words(n);
      return name.startsWith(q) || name.includes(` ${q}`);
    })));
}

/**
 * An answer old enough that the daily run would look at the company again if you asked (older than
 * `TIP_ANSWER_FRESH_DAYS`) — companies change, so the answer offers "Ask for an update".
 */
export const needsUpdate = (t: Pick<TipRequest, 'answer'>, now = new Date()) => !!t.answer && !tipAnswerFresh(t.answer, now);

/** "Research from November 2, 2026 · 41 days ago" — when the answer's research was done, for trust. */
export function researchDateLine(t: Pick<TipRequest, 'answer'>, now = new Date()): string {
  const date = t.answer?.date;
  if (!date) return '';
  const d = new Date(`${date}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  const when = d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  const days = daysBetween(`${date}T12:00:00`, now);
  return `Research from ${when} · ${ago(days)}`;
}

/**
 * A company Claude couldn't find under this name — so the tip check can suggest the ticker before you ask again
 * with the same words.
 */
export const notFoundBefore = <T extends Pick<TipRequest, 'key' | 'answer'>>(key: string, tips: readonly T[]) =>
  !!key && tips.some((t) => t.key === key && t.answer?.verdict === 'not-found');
