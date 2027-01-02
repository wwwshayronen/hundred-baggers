/**
 * "What they said" — the answer you got after talking a stock over with someone you trust. Kept in your own account,
 * shown next to your call and in your file, and never part of what you share. Pure: no window, no storage.
 */

export type TalkLean = 'for' | 'mixed' | 'against';

export interface Talk {
  id: string;
  /** When you noted it (ISO). */
  at: string;
  /** Who, in your words ("Dad"). Empty = "someone you trust". */
  who: string;
  lean: TalkLean;
  /** What they said, in your words. Optional. */
  words: string;
}

/** Everything about talking one stock over. */
export interface StockTalk {
  ticker: string;
  /** You sent the take and haven't noted an answer yet. */
  askedAt?: string;
  /** Newest first. */
  talks: Talk[];
}

export type TalkBook = Record<string, StockTalk>;

export const TALK_WHO_MAX = 30;
export const TALK_WORDS_MAX = 280;
/** Today reminds you from the next day, for two weeks — after that an answer isn't coming. */
export const TALK_REMIND_DAYS = { from: 1, until: 14 } as const;

export const TALK_LEANS: readonly { id: TalkLean; label: string; tone: 'good' | 'ok' | 'bad' }[] = [
  { id: 'for', label: 'Liked it', tone: 'good' },
  { id: 'mixed', label: 'Saw both sides', tone: 'ok' },
  { id: 'against', label: 'Had doubts', tone: 'bad' },
];
export const TALK_WHO: readonly string[] = ['Partner', 'Parent', 'Friend'];

export const leanOf = (lean: TalkLean) => TALK_LEANS.find((l) => l.id === lean)!;

const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s));
const tidy = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max).trim() : '');

/** A talk that is safe to save and show, or null if it's missing what matters (when, and how they felt). */
export function cleanTalk(raw: unknown): Talk | null {
  const t = raw as Partial<Talk> | null | undefined;
  if (!t || typeof t.id !== 'string' || !t.id || !isIso(t.at) || !TALK_LEANS.some((l) => l.id === t.lean)) return null;
  return { id: t.id, at: t.at, who: tidy(t.who, TALK_WHO_MAX), lean: t.lean!, words: tidy(t.words, TALK_WORDS_MAX) };
}

/** Read what the account holds: { [reportId]: { ticker, askedAt?, talks: { [talkId]: Talk } } }. */
export function cleanTalkBook(raw: unknown): TalkBook {
  const book: TalkBook = {};
  if (!raw || typeof raw !== 'object') return book;
  for (const [id, v] of Object.entries(raw as Record<string, { ticker?: unknown; askedAt?: unknown; talks?: unknown } | null>)) {
    const entries = v?.talks && typeof v.talks === 'object' ? Object.values(v.talks) : [];
    const talks = entries.map(cleanTalk).filter((t): t is Talk => !!t).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const askedAt = isIso(v?.askedAt) ? v.askedAt : undefined;
    if (talks.length || askedAt) book[id] = { ticker: tidy(v?.ticker, 12), talks, ...(askedAt ? { askedAt } : {}) };
  }
  return book;
}

/** Who it was, mid-sentence: "your partner", "Dad", "someone you trust". */
export function whoText(who: string): string {
  if (!who) return 'someone you trust';
  return TALK_WHO.some((w) => w.toLowerCase() === who.toLowerCase()) ? `your ${who.toLowerCase()}` : who;
}

/** "Your partner had doubts" */
export function talkSentence(t: Pick<Talk, 'who' | 'lean'>): string {
  const s = `${whoText(t.who)} ${leanOf(t.lean).label.toLowerCase()}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Sent stocks still waiting on an answer and worth a reminder today, longest wait first. `except`: today's pick —
 * its own "Your call" card already asks, and Today never shows the same thing twice.
 */
export function talksWaiting(book: TalkBook, now = new Date(), except?: string): { id: string; ticker: string; askedAt: string }[] {
  return Object.entries(book)
    .flatMap(([id, s]) => {
      if (!s.askedAt || !s.ticker || id === except) return [];
      const days = (now.getTime() - Date.parse(s.askedAt)) / 864e5;
      return days >= TALK_REMIND_DAYS.from && days <= TALK_REMIND_DAYS.until ? [{ id, ticker: s.ticker, askedAt: s.askedAt }] : [];
    })
    .sort((a, b) => Date.parse(a.askedAt) - Date.parse(b.askedAt));
}
