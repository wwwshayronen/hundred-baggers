import type { Report } from '@hb/shared';
import { buyAmountCopy, type MoneyPlan } from './moneyPlan.ts';

/**
 * "How to buy it" — a plain-words guide for someone who has never placed an order.
 * The app never trades; this explains what to do at your own broker, tailored to
 * where the stock is listed (main US exchange, over-the-counter, or abroad).
 */

export type ListingKind = 'us' | 'otc' | 'foreign' | 'unknown';

export interface Listing {
  kind: ListingKind;
  /** Exchange as the research wrote it, e.g. "NASDAQ". */
  exchange: string;
  /** Where it trades, in plain words: "the NASDAQ, a main US stock exchange". */
  where: string;
  /** Country for foreign listings ("Canada"). */
  country?: string;
  /** Currency you'll pay in, when not US dollars. */
  currency?: string;
  /** How easy it is to buy: shown as a short chip. */
  ease: { label: string; tone: 'good' | 'ok' | 'bad' };
  /** One or two sentences on what's special about buying here. */
  note: string;
}

export interface BuyStep {
  id: 'find' | 'amount' | 'limit' | 'after';
  title: string;
  detail: string;
  /** Optional word in the Investing words guide (#/learn/<id>). */
  learn?: { id: string; label: string };
}

const US_MAIN = ['NASDAQ', 'NYSE', 'NYSE AMERICAN', 'NYSE ARCA', 'AMEX', 'CBOE'];

const FOREIGN: { match: RegExp; country: string; currency: string; name: string }[] = [
  { match: /^(TSXV?|TSX-V|TSX VENTURE|CSE|NEO|CBOE CANADA)$/, country: 'Canada', currency: 'Canadian dollars', name: 'a Canadian exchange' },
  { match: /^(LSE|AIM|LSE AIM|LON|LONDON)$/, country: 'the UK', currency: 'British pounds', name: 'the London Stock Exchange' },
  { match: /^(TASE|TLV|TEL AVIV)$/, country: 'Israel', currency: 'Israeli shekels', name: 'the Tel Aviv Stock Exchange' },
  { match: /^(ASX)$/, country: 'Australia', currency: 'Australian dollars', name: 'the Australian Securities Exchange' },
  { match: /^(XETRA|FRA|FWB|ETR)$/, country: 'Germany', currency: 'euros', name: 'a German exchange' },
  { match: /^(EURONEXT|EPA|AMS|EBR|ELI)/, country: 'Europe', currency: 'euros', name: 'Euronext' },
  { match: /^(STO|OMX|NASDAQ STOCKHOLM|NASDAQ COPENHAGEN|NASDAQ HELSINKI|OSE|OSLO)/, country: 'the Nordics', currency: 'local currency (kronor, kroner or euros)', name: 'a Nordic exchange' },
  { match: /^(SIX|SWX)$/, country: 'Switzerland', currency: 'Swiss francs', name: 'the Swiss exchange' },
  { match: /^(WSE|GPW|WARSAW|NEWCONNECT)$/, country: 'Poland', currency: 'Polish zloty', name: 'the Warsaw Stock Exchange' },
  { match: /^(TSE|TYO|JPX)$/, country: 'Japan', currency: 'Japanese yen', name: 'the Tokyo Stock Exchange' },
  { match: /^(HKEX|HKG|SEHK)$/, country: 'Hong Kong', currency: 'Hong Kong dollars', name: 'the Hong Kong exchange' },
  { match: /^(SGX)$/, country: 'Singapore', currency: 'Singapore dollars', name: 'the Singapore exchange' },
];

/** Works out where a stock trades and what that means for buying it. */
export function listingFor(exchangeRaw: string): Listing {
  const exchange = exchangeRaw.trim();
  const ex = exchange.toUpperCase().replace(/\s+/g, ' ');
  if (US_MAIN.includes(ex) || /^NASDAQ (GS|GM|CM|GLOBAL|CAPITAL)/.test(ex)) {
    return {
      kind: 'us', exchange, where: `the ${exchange}, a main US stock exchange`,
      ease: { label: 'Easy to buy', tone: 'good' },
      note: 'Almost every broker sells it, including most apps outside the US. You pay in US dollars.',
    };
  }
  if (/^(OTC|OTCQX|OTCQB|OTC PINK|PINK|OTC MARKETS|OTCMKTS)/.test(ex)) {
    return {
      kind: 'otc', exchange, where: `the ${exchange} — “over the counter”, not a main stock exchange`,
      ease: { label: 'Harder to buy', tone: 'ok' },
      note: 'Some brokers don’t offer over-the-counter stocks or charge extra for them. Fewer shares change hands each day, so prices can jump on small orders — use a limit order, never a market order. Companies here face lighter reporting rules, so lean on the research’s sources.',
    };
  }
  const f = FOREIGN.find((x) => x.match.test(ex));
  if (f) {
    return {
      kind: 'foreign', exchange, where: `${f.name} (${exchange}) in ${f.country}`, country: f.country, currency: f.currency,
      ease: { label: 'Needs a broker with that market', tone: 'ok' },
      note: `Your broker needs access to ${f.country}’s market, and you’ll pay in ${f.currency} — expect a currency-exchange fee (often 0.25–1.5%) each way. Some foreign stocks also trade in the US under a different ticker; if you use that, check the company name matches exactly.`,
    };
  }
  return {
    kind: 'unknown', exchange, where: exchange && exchange !== 'DEMO' ? `the ${exchange}` : 'its home stock exchange',
    ease: { label: 'Check your broker', tone: 'ok' },
    note: 'Search for it at your broker. If it doesn’t show up, the broker may not offer that market — ask them, or compare brokers that do.',
  };
}

/** The four steps, filled in with this company's details. */
export function buySteps(report: Pick<Report, 'ticker' | 'name' | 'exchange'>, plan: Pick<MoneyPlan, 'total'> | null = null): BuyStep[] {
  const l = listingFor(report.exchange);
  return [
    {
      id: 'find',
      title: `Find ${report.ticker} at your broker`,
      detail: `Search for “${report.ticker}”. Before buying, check the name says ${report.name}${l.kind === 'unknown' ? '' : ` and the market says ${l.exchange}`} — different companies can share a ticker in different countries.`,
    },
    {
      id: 'amount',
      ...buyAmountCopy(plan),
      learn: { id: 'diversification', label: 'Why 10 bets?' },
    },
    {
      id: 'limit',
      title: 'Choose a “limit” order, not “market”',
      detail: 'A limit order sets the most you’ll pay per share — set it at or just above the latest price. Small companies trade less, so a market order can fill at a surprisingly high price. If it doesn’t fill today, that’s fine: it waits, or you try again.',
      learn: { id: 'limit-order', label: 'What’s a limit order?' },
    },
    {
      id: 'after',
      title: 'Write down why, then leave it alone',
      detail: 'Add it to My 10 with your reasons so the app can remind you to check the story every few months. Turning off price alerts helps — the daily price tells you little about a 10-year idea.',
      learn: { id: 'thesis', label: 'Your reasons' },
    },
  ];
}

/**
 * The gap between what buyers offer and sellers ask, as a % of the price —
 * an example with round numbers so beginners see why limit orders matter.
 */
export function spreadExample(bid: number, ask: number): { pct: number; costPer1000: number } {
  if (!(bid > 0) || !(ask >= bid)) return { pct: 0, costPer1000: 0 };
  const mid = (bid + ask) / 2;
  const pct = ((ask - bid) / mid) * 100;
  // Buying at the ask instead of the middle costs half the spread.
  return { pct: Math.round(pct * 10) / 10, costPer1000: Math.round((1000 * (ask - mid)) / ask) };
}
