import { PORTFOLIO_SIZE, type StoryCheck } from '@hb/shared';
import { dueHoldings } from './storyCheck.ts';

/**
 * A plain-words check-up of the whole "My 10": is it spread out, have you written
 * your reasons, and which holding is the weakest.
 * Pure logic — the Portfolio screen renders it.
 */

export type Tone = 'good' | 'ok' | 'bad';

export interface HealthHolding {
  slot: number;
  ticker: string;
  sector: string;
  note: string;
  fitScore: number | null;
  /** When bought — with storyCheck, decides whether a story check-up is due. */
  addedAt?: string;
  storyCheck?: StoryCheck;
}

export interface HealthRow {
  id: 'spread' | 'reasons' | 'story' | 'weakest' | 'room' | 'lookback';
  tone: Tone;
  title: string;
  body: string;
  /** Slot of the holding the row points at (tapping opens it). */
  slot?: number;
  action?: string;
}

/** Words that say nothing about what kind of business it is. */
const STOP = new Set([
  'and', 'for', 'the', 'with', 'from', 'into', 'other', 'company', 'companies', 'services', 'service',
  'products', 'product', 'business', 'businesses', 'solutions', 'small', 'large', 'manufacturing',
  'distribution', 'provider', 'providers', 'acquirer', 'specialty', 'based', 'related',
]);

/** Matching key for a word: "ports" and "port" are the same theme; "logistics" stays itself. */
const stem = (w: string) => (w.length > 4 && w.endsWith('s') && !/(ss|ics)$/.test(w) ? w.slice(0, -1) : w);

/** Meaningful words of a sector label (lower-case, no filler), keyed by stem. */
export function sectorWords(sector: string): { key: string; word: string }[] {
  const words = sector.toLowerCase().replace(/&/g, ' ').match(/[a-z][a-z-]*/g) ?? [];
  const out = new Map<string, string>();
  for (const w of words) if (w.length >= 4 && !STOP.has(w) && !out.has(stem(w))) out.set(stem(w), w);
  return [...out].map(([key, word]) => ({ key, word }));
}

/**
 * The theme shared by the most holdings, when it's enough to matter:
 * at least 3 holdings, or 2 when that's more than a third of a small portfolio.
 */
export function concentration(holdings: Pick<HealthHolding, 'ticker' | 'sector'>[]): { word: string; tickers: string[] } | null {
  const by = new Map<string, { word: string; tickers: string[] }>();
  for (const h of holdings) {
    for (const { key, word } of sectorWords(h.sector)) {
      const g = by.get(key) ?? { word, tickers: [] };
      if (!g.tickers.includes(h.ticker)) g.tickers.push(h.ticker);
      by.set(key, g);
    }
  }
  let best: { word: string; tickers: string[] } | null = null;
  for (const g of by.values()) if (!best || g.tickers.length > best.tickers.length) best = g;
  if (!best) return null;
  const n = best.tickers.length;
  return n >= 3 || (n >= 2 && n > holdings.length / 3) ? best : null;
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function portfolioHealth(holdings: HealthHolding[], size = PORTFOLIO_SIZE): HealthRow[] {
  if (!holdings.length) return [];
  const rows: HealthRow[] = [];
  const n = holdings.length;

  // 1. Spread across industries.
  const known = holdings.filter((h) => h.sector.trim());
  const c = concentration(known);
  if (c) {
    rows.push({
      id: 'spread', tone: c.tickers.length >= 4 ? 'bad' : 'ok',
      title: `${c.tickers.length} of ${n} are tied to ${c.word}`,
      body: `${list(c.tickers)} share one theme. If that industry has a bad decade, they could all fall together — think twice before adding another.`,
    });
  } else if (known.length >= 2) {
    rows.push({
      id: 'spread', tone: 'good',
      title: 'Spread across different industries',
      body: 'No single kind of business dominates, so one industry’s bad luck won’t sink most of your 10.',
    });
  }

  // 2. Your reasons, written down.
  const missing = holdings.filter((h) => !h.note.trim());
  if (missing.length) {
    rows.push({
      id: 'reasons', tone: missing.length > n / 2 ? 'bad' : 'ok',
      title: `Reasons written for ${n - missing.length} of ${n}`,
      body: `Write a line on why you own ${missing[0]!.ticker}. It’s what keeps you calm — or tells you when to sell — when the price swings.`,
      slot: missing[0]!.slot, action: `Write reasons for ${missing[0]!.ticker}`,
    });
  } else {
    rows.push({ id: 'reasons', tone: 'good', title: `Reasons written for all ${n}`, body: 'Re-read them every few months and check the story is still true.' });
  }

  // 3. Story check-ups — every few months, look at the story, not the price.
  const dated = holdings.filter((h): h is HealthHolding & { addedAt: string } => !!h.addedAt);
  if (dated.length) {
    const due = dueHoldings(dated);
    if (due.length) {
      const first = due[0]!;
      rows.push({
        id: 'story', tone: 'ok',
        title: due.length === 1 ? `${first.ticker} is due a story check` : `${due.length} holdings are due a story check`,
        body: `${first.storyCheck ? 'It’s been 3 months since you last checked' : 'You haven’t checked it since you bought it'}${due.length > 1 ? ` (${list(due.map((h) => h.ticker))})` : ''}. Two minutes: is what you bought it for still happening?`,
        slot: first.slot, action: `Check the story of ${first.ticker}`,
      });
    } else {
      rows.push({ id: 'story', tone: 'good', title: 'Story checks up to date', body: 'You’ve looked at every holding in the last 3 months. We’ll flag the next one when it’s due.' });
    }
  }

  // 4. Weakest link — only worth flagging when it's genuinely weak.
  const scored = holdings.filter((h): h is HealthHolding & { fitScore: number } => h.fitScore !== null);
  const weakest = scored.reduce<(typeof scored)[number] | null>((w, h) => (!w || h.fitScore < w.fitScore ? h : w), null);
  if (weakest && weakest.fitScore < 5) {
    rows.push({
      id: 'weakest', tone: 'bad',
      title: `${weakest.ticker} is your weakest fit (${weakest.fitScore.toFixed(1)})`,
      body: 'Not a reason to sell on its own. Open its check-up and see if the story you bought is still happening.',
      slot: weakest.slot, action: `Check up on ${weakest.ticker}`,
    });
  }

  // 5. A full 10: how to make room. (Open slots have their own row in the list of stocks.)
  if (n >= size) {
    rows.push({ id: 'room', tone: 'good', title: `All ${size} slots filled`, body: 'To add a new idea, swap out the one you believe in least — not the one that fell most.' });
  }

  return rows;
}

/** What needs you, most pressing first, apart from what's already fine (which can sit folded). */
export function splitHealth<T extends { tone: Tone }>(rows: T[]): { look: T[]; fine: T[] } {
  return {
    look: [...rows.filter((r) => r.tone === 'bad'), ...rows.filter((r) => r.tone === 'ok')],
    fine: rows.filter((r) => r.tone === 'good'),
  };
}
