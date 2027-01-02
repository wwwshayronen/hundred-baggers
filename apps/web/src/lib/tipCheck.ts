/**
 * "Heard about a stock?" — a calm check of a tip before you trust it.
 * Pure logic: where the tip came from and what caught your eye → plain-words notes, most serious first;
 * plus matching what you typed against companies Claude already researched for you.
 */
import { tipKey, type TipRequest, type TipVerdict } from '@hb/shared';

export type TipSource = 'friend' | 'social' | 'news' | 'paid' | 'self';
export type TipHook = 'price-up' | 'cheap' | 'story' | 'growing' | 'trusted' | 'urgent';
export type Tone = 'good' | 'ok' | 'bad';

/** Where a note can send you to learn more: a course lesson or a glossary word. */
export type TipLearn = { lesson: string; label: string } | { term: string; label: string };

export interface TipNote {
  id: TipSource | TipHook;
  tone: Tone;
  title: string;
  body: string;
  learn?: TipLearn;
}

export const TIP_SOURCES: { id: TipSource; label: string }[] = [
  { id: 'friend', label: 'A friend, family or someone at work' },
  { id: 'social', label: 'Social media, YouTube or a forum' },
  { id: 'news', label: 'The news, TV or a podcast' },
  { id: 'paid', label: 'An ad, newsletter or paid tip service' },
  { id: 'self', label: 'I came across it myself' },
];

export const TIP_HOOKS: { id: TipHook; label: string }[] = [
  { id: 'price-up', label: 'Its price shot up' },
  { id: 'cheap', label: 'The share price is low' },
  { id: 'story', label: 'An exciting product or idea' },
  { id: 'growing', label: 'Its sales are growing fast' },
  { id: 'trusted', label: 'Someone I trust owns it' },
  { id: 'urgent', label: 'It felt urgent — “don’t miss out”' },
];

const SOURCE_NOTES: Partial<Record<TipSource, TipNote>> = {
  social: {
    id: 'social', tone: 'bad', title: 'Hype spreads fast online',
    body: 'Some posters own the stock and gain when others buy; some are paid to promote it. Lots of likes and views aren’t evidence.',
  },
  paid: {
    id: 'paid', tone: 'bad', title: 'Paid promotion is a classic warning sign',
    body: 'In a “pump and dump”, promoters hype a small stock, sell while new buyers push the price up, and the price collapses. Be extra careful with tips you didn’t ask for.',
  },
  news: {
    id: 'news', tone: 'ok', title: 'By the time it’s news, many already know',
    body: 'A story that’s everywhere is rarely overlooked — and the biggest winners usually start out as companies few people follow. Good stories can still be good companies; just don’t let the buzz do the checking.',
  },
  friend: {
    id: 'friend', tone: 'ok', title: 'A tip is a starting point, not research',
    body: 'Ask what they like about the business itself — not just the price. Their reasons, money and timeline may be different from yours.',
  },
};

const HOOK_NOTES: Record<TipHook, TipNote> = {
  urgent: {
    id: 'urgent', tone: 'bad', title: 'Urgency is a pressure tactic',
    body: 'A company worth holding for 10 years will still be there next week. Taking your time is never the mistake here.',
    learn: { lesson: 'holding-and-selling', label: 'Lesson: holding through the drops' },
  },
  'price-up': {
    id: 'price-up', tone: 'ok', title: 'A rising price shows the past, not the future',
    body: 'Stocks that jumped often fall back. What matters is whether profits can keep growing for years — and what you pay for them today.',
    learn: { lesson: 'price-you-pay', label: 'Lesson: the price you pay' },
  },
  cheap: {
    id: 'cheap', tone: 'ok', title: 'A low share price doesn’t mean cheap',
    body: 'A $2 share can be expensive and a $500 share cheap. What counts is the price compared with the profits behind it.',
    learn: { term: 'peRatio', label: 'What’s a P/E?' },
  },
  story: {
    id: 'story', tone: 'ok', title: 'A great product isn’t always a great stock',
    body: 'It also needs profits that grow, and enough cash to keep growing without piling on debt or new shares.',
    learn: { lesson: 'two-engines', label: 'Lesson: the two engines' },
  },
  trusted: {
    id: 'trusted', tone: 'ok', title: 'Their reasons may not be yours',
    body: 'Ask why they bought it and what would make them sell. If you can’t explain the business in a sentence yourself, you’ll find it hard to hold when it drops.',
  },
  growing: {
    id: 'growing', tone: 'good', title: 'Fast growth is a good place to start looking',
    body: 'Growth is the first engine of a 100-bagger. Check that profits grow too — not only sales — and that it isn’t paid for with debt or new shares.',
    learn: { lesson: 'two-engines', label: 'Lesson: the two engines' },
  },
};

const RANK: Record<Tone, number> = { bad: 0, ok: 1, good: 2 };

/** The notes for this tip, most serious first (warnings → things to keep in mind → good signs). */
export function tipNotes(source: TipSource | null, hooks: readonly TipHook[]): TipNote[] {
  const notes: TipNote[] = [];
  const s = source ? SOURCE_NOTES[source] : undefined;
  if (s) notes.push(s);
  for (const h of TIP_HOOKS) if (hooks.includes(h.id)) notes.push(HOOK_NOTES[h.id]);
  // A friend's tip and "someone I trust owns it" say the same thing — keep the sharper hook note.
  const deduped = hooks.includes('trusted') ? notes.filter((n) => n.id !== 'friend') : notes;
  return deduped.map((n, i) => [n, i] as const).sort((a, b) => RANK[a[0].tone] - RANK[b[0].tone] || a[1] - b[1]).map(([n]) => n);
}

export interface TipSummary { tone: Tone; title: string; body: string }

/** One headline for the check — about the tip, never about whether to buy. */
export function tipSummary(notes: readonly TipNote[]): TipSummary {
  const bad = notes.filter((n) => n.tone === 'bad').length;
  if (bad) {
    return {
      tone: 'bad',
      title: bad > 1 ? `${bad} warning signs — slow down` : 'One warning sign — slow down',
      body: 'That doesn’t mean the company is bad. It means the tip itself isn’t evidence — the business has to earn your trust on its own.',
    };
  }
  if (notes.some((n) => n.tone === 'ok')) {
    return {
      tone: 'ok',
      title: 'No red flags — keep these in mind',
      body: 'Nothing alarming in how this tip reached you. A tip is where research starts, not where it ends.',
    };
  }
  return {
    tone: 'good',
    title: 'No warning signs in this tip',
    body: 'Nothing worrying in how you found it. That says nothing about the company yet — check the business the way Claude checks every company.',
  };
}

/** What you typed, tidied: no "$" in front, single spaces, at most 40 characters. */
export function cleanQuery(text: string): string {
  return text.replace(/\s+/g, ' ').trim().replace(/^\$+\s*/, '').slice(0, 40).trim();
}

export type QueryIssue = 'empty' | 'unreadable';

export function queryIssue(text: string): QueryIssue | null {
  const q = cleanQuery(text);
  if (!q) return 'empty';
  if (!/\p{L}/u.test(q)) return 'unreadable';
  return null;
}

interface Researched { id: string; ticker: string; name: string; createdAt: string }

/**
 * Companies Claude already researched that match what you typed: the exact ticker first,
 * then names where a word starts with it (3+ characters, so "a" doesn't match everything). At most 3.
 */
export function findResearched<T extends Researched>(text: string, reports: readonly T[]): T[] {
  const q = cleanQuery(text).toLowerCase();
  if (!q) return [];
  const exact = reports.filter((r) => r.ticker.toLowerCase() === q);
  const byName = q.length < 3 ? [] : reports.filter((r) => {
    if (exact.includes(r)) return false;
    const name = r.name.toLowerCase();
    return name.startsWith(q) || name.includes(` ${q}`);
  });
  return [...exact, ...byName].slice(0, 3);
}

/** The steps of the check. */
export const TIP_STEPS = ['which', 'heard', 'check'] as const;
export type TipStep = (typeof TIP_STEPS)[number];
export const TIP_STEP_NAME: Record<TipStep, string> = { which: 'which company', heard: 'how you heard', check: 'the tip check' };

/* ---------- Asking Claude to research it (the daily run answers; see packages/shared/src/tips.ts) ---------- */

/** What the check's last step offers for this company. */
export type AskState<R, T> =
  | { kind: 'researched'; report: R }
  | { kind: 'waiting'; tip: T }
  | { kind: 'answered'; tip: T }
  | { kind: 'ask'; key: string };

/**
 * Already researched (exact ticker) → open it; asked before → waiting or answered; otherwise offer to ask.
 * A name match isn't enough to skip asking — "Apple" could match "Apple Hospitality".
 */
export function askState<R extends Researched, T extends Pick<TipRequest, 'key' | 'answer'>>(
  text: string, reports: readonly R[], tips: readonly T[],
): AskState<R, T> | null {
  const key = tipKey(cleanQuery(text));
  if (!key || queryIssue(text)) return null;
  const q = cleanQuery(text).toLowerCase();
  const report = reports.find((r) => r.ticker.toLowerCase() === q);
  if (report) return { kind: 'researched', report };
  const tip = tips.find((t) => t.key === key);
  if (tip) return tip.answer ? { kind: 'answered', tip } : { kind: 'waiting', tip };
  return { kind: 'ask', key };
}

/** A short label for how Claude answered. */
export const VERDICT_LABEL: Record<TipVerdict, string> = {
  researched: 'Could fit — Claude researched it',
  'not-a-fit': 'Not a 100-bagger candidate',
  'not-found': 'Couldn’t find it',
};

/* ---------- The four things Claude checks first — and how to look each one up yourself ---------- */

export interface CompanyCheck { title: string; body: string; term: string; word: string; /** Added to the company's name in a web search. */ search: string }
export const CLAUDE_CHECKS: readonly CompanyCheck[] = [
  { title: 'Is it still small?', body: 'Usually under $1 billion in market value. A $500 billion giant would need to become worth $50 trillion to grow 100×.', term: 'marketCap', word: 'market value', search: 'market cap' },
  { title: 'Does it earn a lot on the money it puts back in?', body: 'Return on capital (ROIC) of 15% or more lets growth pay for itself.', term: 'roic', word: 'return on capital', search: 'ROIC return on capital' },
  { title: 'Do the founders or bosses own a big piece?', body: 'Bosses with a lot of their own money in it tend to think in decades, not quarters.', term: 'insiderOwnership', word: 'insider ownership', search: 'insider ownership' },
  { title: 'Is the price sensible for the profits?', body: 'Even a great company can be a poor buy at too high a price.', term: 'peRatio', word: 'price compared with profits', search: 'P/E ratio' },
];

/** A web search for one check. "stock" keeps a common word ("Apple", "Target") on the company. */
export const checkSearchUrl = (query: string, c: Pick<CompanyCheck, 'search'>) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${cleanQuery(query)} stock ${c.search}`)}`;
