import type { MetricKey } from '@hb/shared';

export interface GlossaryEntry {
  /** The professional name, so users learn the real vocabulary. */
  term: string;
  what: string;
  good: string;
  why100x: string;
}

/**
 * The teaching layer behind every ⓘ icon. Claude's report adds a second,
 * company-specific explanation on top of these.
 */
export const GLOSSARY: Record<MetricKey, GlossaryEntry> = {
  revenueGrowth: {
    term: 'Revenue CAGR',
    what: 'How fast the company’s sales grow each year, on average. 25% means sales roughly double every 3 years.',
    good: '20%+ a year is strong. Under 10% is slow for a 100-bagger.',
    why100x: 'A stock can’t go up 100× unless the business itself gets many times bigger. Sales growth is the first engine.',
  },
  freeCashFlow: {
    term: 'Free cash flow (FCF)',
    what: 'The cash left over after paying all the bills and the investments needed to keep growing. It’s the money the owners could actually take out.',
    good: 'Positive and rising year after year.',
    why100x: 'Profits on paper can be massaged; cash is hard to fake. Rising cash lets a company grow without borrowing or selling new shares.',
  },
  roic: {
    term: 'Return on invested capital (ROIC)',
    what: 'How much profit the business makes on each dollar put into it. 20% means every $100 invested earns $20 a year.',
    good: '15%+ is strong; 25%+ is exceptional.',
    why100x: 'This is the compounding engine: a company that earns 20% on its money and can keep reinvesting it grows fast without needing outside cash.',
  },
  grossMargin: {
    term: 'Gross margin',
    what: 'From every $100 of sales, how much is left after the direct cost of making the product.',
    good: '50%+ for software and brands, 30%+ for most other businesses.',
    why100x: 'High margins usually mean pricing power — customers pay because they really want it, not just because it’s cheap.',
  },
  netCash: {
    term: 'Net cash (cash − debt)',
    what: 'All the cash in the bank minus everything the company owes. Positive means more cash than debt.',
    good: 'Positive, or debt that could be paid off with 2–3 years of free cash flow.',
    why100x: 'A 100-bagger has to survive 10–20 years, including recessions. Too much debt is how good companies die before they get there.',
  },
  shareCount: {
    term: 'Dilution (share count growth)',
    what: 'How fast the number of shares grows. Every new share shrinks your slice of the company. Negative means the company is buying shares back.',
    good: 'Under 1% a year, or shrinking.',
    why100x: 'If the company doubles but the shares double too, your slice stays the same. Your returns come per share.',
  },
  insiderOwnership: {
    term: 'Insider ownership',
    what: 'The share of the company owned by its founders, executives and directors.',
    good: '15%+ is strong. Look for insiders buying, not just selling.',
    why100x: 'The 100 Baggers study found “owner-operators” over-represented: when the boss gets rich only if you get rich, decisions tend to be long-term.',
  },
  marketCap: {
    term: 'Market capitalisation',
    what: 'The total price of all the company’s shares — what the stock market says the whole company is worth today.',
    good: 'For 100× potential, under $1B (smaller = more room).',
    why100x: 'A $300M company becoming $30B is possible. A $100B company becoming $10 trillion is close to impossible.',
  },
  priceToFcf: {
    term: 'Price to free cash flow (P/FCF)',
    what: 'How many years of today’s free cash flow you pay for when you buy the whole company.',
    good: 'Under 20 is reasonable; fast growers can justify more.',
    why100x: 'The second engine: buying at a low multiple that later rises can multiply your return on top of business growth.',
  },
  peRatio: {
    term: 'Price to earnings (P/E)',
    what: 'How many years of today’s profit you pay for. A P/E of 15 means you pay $15 for each $1 of yearly profit.',
    good: 'Under 20 is reasonable; compare it with how fast profits grow.',
    why100x: 'Paying too much can cap your upside even if the business does well.',
  },
};
