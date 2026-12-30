import type { Report } from '@hb/shared';
import { money } from './format.ts';
import { localMoney } from './localMoney.ts';
import { buyAmountCopy, perStock, type MoneyPlan } from './moneyPlan.ts';

/**
 * "How to buy it" — a plain-words guide for someone who has never placed an order.
 * The app never trades; this explains what to do at your own broker, tailored to
 * where the stock is listed (main US exchange, over-the-counter, or abroad).
 */

export type ListingKind = 'us' | 'otc' | 'foreign' | 'unknown';

/** The money a market prices its shares in. */
export interface MarketMoney {
  /** As written next to an amount: "£", "NOK", "zł". */
  symbol: string;
  /** In a sentence: "you'll pay in British pounds". */
  name: string;
  /** Written after the number: "42.30 zł". */
  after?: boolean;
  /** Markets that show prices in the small coin: 185p is £1.85. */
  coin?: { suffix: string; name: string; whole: string };
}

export interface Listing {
  kind: ListingKind;
  /** Exchange as the research wrote it, e.g. "NASDAQ". */
  exchange: string;
  /** Where it trades, in plain words: "the NASDAQ, a main US stock exchange". */
  where: string;
  /** The place in a word or two, for a short line: "London", "Oslo". */
  place?: string;
  /** Country for foreign listings ("Canada"). */
  country?: string;
  /** Currency you'll pay in, when not US dollars. */
  currency?: string;
  money?: MarketMoney;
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

const US_MAIN = ['NASDAQ', 'NYSE', 'NYSE AMERICAN', 'NYSE ARCA', 'NYSE MKT', 'AMEX', 'CBOE', 'CBOE BZX'];

const USD: MarketMoney = { symbol: '$', name: 'US dollars' };
const EUR: MarketMoney = { symbol: '€', name: 'euros' };
const GBP: MarketMoney = { symbol: '£', name: 'British pounds', coin: { suffix: 'p', name: 'pence', whole: 'pounds' } };
const ILS: MarketMoney = { symbol: '₪', name: 'Israeli shekels', coin: { suffix: ' agorot', name: 'agorot', whole: 'shekels' } };

interface Market { match: RegExp; country: string; place: string; name: string; money?: MarketMoney; currency?: string }

/**
 * Markets outside the US, found by the words in the exchange's name, however the research writes it ("LSE AIM", "London AIM",
 * "AIM"). First match wins, so a city comes before the group that runs its exchange ("Euronext Oslo" is Oslo).
 */
const FOREIGN: Market[] = [
  { match: /\b(OSLO|OSE|OSL)\b/, country: 'Norway', place: 'Oslo', name: 'the Oslo stock exchange', money: { symbol: 'NOK', name: 'Norwegian kroner' } },
  { match: /\b(STOCKHOLM|STO|SPOTLIGHT|NGM)\b/, country: 'Sweden', place: 'Stockholm', name: 'the Stockholm stock exchange', money: { symbol: 'SEK', name: 'Swedish kronor' } },
  { match: /\b(COPENHAGEN|CPH)\b/, country: 'Denmark', place: 'Copenhagen', name: 'the Copenhagen stock exchange', money: { symbol: 'DKK', name: 'Danish kroner' } },
  { match: /\b(HELSINKI|HEL)\b/, country: 'Finland', place: 'Helsinki', name: 'the Helsinki stock exchange', money: EUR },
  { match: /\b(OMX|FIRST NORTH|NASDAQ NORDIC)\b/, country: 'the Nordics', place: 'the Nordics', name: 'a Nordic exchange', currency: 'local currency (kronor, kroner or euros)' },
  { match: /\b(MILAN|BORSA ITALIANA|BIT)\b/, country: 'Italy', place: 'Milan', name: 'the Milan stock exchange', money: EUR },
  { match: /\b(MADRID|BME)\b/, country: 'Spain', place: 'Madrid', name: 'the Madrid stock exchange', money: EUR },
  { match: /\b(VIENNA|WBAG)\b/, country: 'Austria', place: 'Vienna', name: 'the Vienna stock exchange', money: EUR },
  { match: /\b(EURONEXT|EPA|AMS|EBR|ELI|PARIS|AMSTERDAM|BRUSSELS|LISBON)\b/, country: 'Europe', place: 'Europe', name: 'Euronext', money: EUR },
  { match: /\b(XETRA|FRA|FWB|ETR|FRANKFURT)\b/, country: 'Germany', place: 'Germany', name: 'a German exchange', money: EUR },
  { match: /\b(LSE|AIM|LON|LONDON)\b/, country: 'the UK', place: 'London', name: 'the London Stock Exchange', money: GBP },
  { match: /\b(TSXV?|TSX-V|TORONTO|NEO|CBOE CANADA|CSE)\b/, country: 'Canada', place: 'Canada', name: 'a Canadian exchange', money: { symbol: 'C$', name: 'Canadian dollars' } },
  { match: /\b(TASE|TLV|TEL AVIV)\b/, country: 'Israel', place: 'Tel Aviv', name: 'the Tel Aviv Stock Exchange', money: ILS },
  { match: /\b(ASX)\b/, country: 'Australia', place: 'Australia', name: 'the Australian Securities Exchange', money: { symbol: 'A$', name: 'Australian dollars' } },
  { match: /\b(SIX|SWX|ZURICH)\b/, country: 'Switzerland', place: 'Switzerland', name: 'the Swiss exchange', money: { symbol: 'CHF', name: 'Swiss francs' } },
  { match: /\b(WSE|GPW|WARSAW|NEWCONNECT)\b/, country: 'Poland', place: 'Warsaw', name: 'the Warsaw Stock Exchange', money: { symbol: 'zł', name: 'Polish złoty', after: true } },
  { match: /\b(TSE|TYO|JPX|TOKYO)\b/, country: 'Japan', place: 'Tokyo', name: 'the Tokyo Stock Exchange', money: { symbol: '¥', name: 'Japanese yen' } },
  { match: /\b(HKEX|HKG|SEHK|HONG KONG)\b/, country: 'Hong Kong', place: 'Hong Kong', name: 'the Hong Kong exchange', money: { symbol: 'HK$', name: 'Hong Kong dollars' } },
  { match: /\b(SGX|SINGAPORE)\b/, country: 'Singapore', place: 'Singapore', name: 'the Singapore exchange', money: { symbol: 'S$', name: 'Singapore dollars' } },
];

/** "Oslo Børs" → "OSLO BORS": accents and case don't decide which market it is. */
const plainName = (s: string) => s.replace(/ø/gi, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

/** Works out where a stock trades and what that means for buying it. */
export function listingFor(exchangeRaw: string): Listing {
  const exchange = exchangeRaw.trim();
  const ex = plainName(exchange);

  if (US_MAIN.includes(ex) || /^NASDAQ (GS|GM|CM|GLOBAL|CAPITAL)/.test(ex)) {
    return {
      kind: 'us', exchange, where: `the ${exchange}, a main US stock exchange`, place: 'the US', money: USD,
      ease: { label: 'Easy to buy', tone: 'good' },
      note: 'Almost every broker sells it, including most apps outside the US. You pay in US dollars.',
    };
  }
  if (/^(OTC|OTCQX|OTCQB|OTC PINK|PINK|OTC MARKETS|OTCMKTS)/.test(ex)) {
    return {
      kind: 'otc', exchange, where: `the ${exchange} — “over the counter”, not a main stock exchange`, place: 'the US', money: USD,
      ease: { label: 'Harder to buy', tone: 'ok' },
      note: 'Some brokers don’t offer over-the-counter stocks or charge extra for them. Fewer shares change hands each day, so prices can jump on small orders — use a limit order, never a market order. Companies here face lighter reporting rules, so lean on the research’s sources.',
    };
  }
  const f = FOREIGN.find((x) => x.match.test(ex));
  if (f) {
    const currency = f.money?.name ?? f.currency!;
    return {
      kind: 'foreign', exchange, where: `${f.name} (${exchange}) in ${f.country}`, place: f.place, country: f.country, currency, money: f.money,
      ease: { label: 'Needs a broker with that market', tone: 'ok' },
      note: `Your broker needs access to ${f.country}’s market, and you’ll pay in ${currency} — expect a currency-exchange fee (often 0.25–1.5%) each way. Some foreign stocks also trade in the US under a different ticker; if you use that, check the company name matches exactly.`,
    };
  }
  return {
    kind: 'unknown', exchange, where: exchange && exchange !== 'DEMO' ? `the ${exchange}` : 'its home stock exchange',
    ease: { label: 'Check your broker', tone: 'ok' },
    note: 'Search for it at your broker. If it doesn’t show up, the broker may not offer that market — ask them, or compare brokers that do.',
  };
}

/** Said next to the Add button when buying isn't as simple as in any broker app; null when it is, or when we don't know. */
export function buyHeadsUp(exchange: string): { title: string; body: string } | null {
  const l = listingFor(exchange);
  if (l.kind === 'otc') return { title: 'Not every broker sells it', body: 'It trades “over the counter”, not on a main exchange' };
  if (l.kind !== 'foreign') return null;
  return {
    // "in pounds" says enough next to London; "dollars" needs its country.
    title: `Trades in ${l.place}, in ${l.currency!.replace(/^[A-Z]\w+ (?!dollars)/, '')}`,
    body: `Your broker needs that market${l.money?.coin ? ` · priced in ${l.money.coin.name}` : ''}`,
  };
}

/** Two weeks after adding, the steps stay beside the decision; after that they'd only be in the way. */
export const justAdded = (decidedAt: string | null | undefined, now = Date.now()): boolean =>
  !!decidedAt && now - Date.parse(decidedAt) < 14 * 864e5;

type Priced = Pick<Report, 'exchange' | 'checklist' | 'sections'>;

export interface SharePrice {
  /** One share, in the market's whole money: 1.85 for 185p. */
  value: number;
  /** As the market shows it, with the whole amount beside a price in pence: "185p (£1.85)". */
  text: string;
  /** Just the market's own way: "185p". */
  short: string;
  /** "Dec 24, 2026", "Nov 2026", or null when the research gives no date. */
  when: string | null;
}

const group = (n: number, digits: number) => n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** 7.3 → "£7.30", 350 → "NOK 350", 42.3 → "42.30 zł". */
export function inMoney(v: number, m: MarketMoney): string {
  const num = group(v, Number.isInteger(v) || v >= 1000 ? 0 : 2);
  return m.after ? `${num} ${m.symbol}` : `${m.symbol}${/^[A-Z]{3}$/.test(m.symbol) ? ' ' : ''}${num}`;
}

const inCoins = (v: number, m: MarketMoney) => {
  const c = Math.round(v * 1000) / 10;
  return `${group(c, Number.isInteger(c) ? 0 : 1)}${m.coin!.suffix}`;
};

/** A price per share the way its market writes it: "167p", "$21". */
export function priceText(v: number, exchange: string): string {
  const m = listingFor(exchange).money ?? USD;
  return m.coin ? inCoins(v, m) : inMoney(v, m);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?';
const DATES = new RegExp(`\\b(?:${MONTH} (\\d{1,2}), (\\d{4})|(\\d{1,2}) ${MONTH} (\\d{4})|${MONTH} (\\d{4}))\\b`);

/** The first date a sentence gives. The research names the price's date before any other. */
function firstDate(text: string): string | null {
  const d = text.match(DATES);
  if (!d) return null;
  const month = MONTHS.find((x) => x === (d[1] ?? d[5] ?? d[7]))!;
  const day = d[2] ?? d[4];
  return `${month}${day ? ` ${Number(day)},` : ''} ${d[3] ?? d[6] ?? d[8]}`;
}

const escape = (s: string) => s.replace(/[$.]/g, '\\$&');

/** The share price a sentence states: "… at 185p on 24 December 2026", "($59.55 a share …". Company-sized amounts and exchange rates aren't one. */
function priceIn(text: string, m: MarketMoney): number | null {
  const n = '(\\d[\\d,]*(?:\\.\\d+)?)';
  const whole = m.after ? `${n}\\s?${escape(m.symbol)}` : `(?<![A-Za-z])${escape(m.symbol)}\\s?${n}`;
  const forms = [whole, ...(m.coin?.suffix === 'p' ? [`${n}p`] : m.coin ? [`${n}\\s?${m.coin.name}`] : [])];
  const found = forms.flatMap((form, i) => {
    const end = '(?![\\d.,]*\\d)(?!\\s?(?:[MBK]|bn|mn|million|billion|thousand)\\b)(?! per (?!share))(?![A-Za-zł])';
    const after = new RegExp(`(?:\\bat|\\bclose of|×)\\s(?:about |roughly |around |~)?${form}${end}`);
    const before = new RegExp(`${form}${end}(?= (?:a|per) share)`);
    return [text.match(after), text.match(before)].flatMap((x) => (x ? [{ at: x.index!, v: Number(x[1]!.replace(/,/g, '')) / (i ? 100 : 1) }] : []));
  }).filter((x) => x.v > 0).sort((a, b) => a.at - b.at);
  return found[0]?.v ?? null;
}

const sizeTexts = (r: Pick<Report, 'checklist' | 'sections'>): string[] => [
  r.sections.flatMap((s) => s.metrics).find((x) => x.key === 'marketCap')?.explain,
  r.checklist.find((c) => c.key === 'smallCap')?.note,
].filter((t): t is string => !!t);

/** What one share cost when Claude researched it, read from the research's own words. Never estimated: null when it isn't stated. */
export function sharePrice(r: Priced): SharePrice | null {
  const m = listingFor(r.exchange).money;
  if (!m) return null;
  for (const text of sizeTexts(r)) {
    const value = priceIn(text, m);
    if (value === null) continue;
    const short = m.coin ? inCoins(value, m) : inMoney(value, m);
    return { value, short, text: m.coin ? `${short} (${inMoney(value, m)})` : short, when: firstDate(text) };
  }
  return null;
}

/** US dollars for one unit of the market's money, at the rate the research used; null when it can't be told from the research. */
export function marketRate(r: Priced): number | null {
  const m = listingFor(r.exchange).money;
  if (!m) return null;
  if (m === USD) return 1;
  const own = localMoney(r);
  if (own?.symbol === m.symbol && own.rate) return own.rate;
  // "about £240M (~$309M)": the same company in both moneys gives the rate.
  const cap = r.sections.flatMap((s) => s.metrics).find((x) => x.key === 'marketCap')?.value;
  const local = cap ? sizeTexts(r).map((t) => localAmount(t, m)).find((v) => v !== null) : null;
  const rate = cap && local ? cap / local : 0;
  return rate > 0 ? rate : null;
}

function localAmount(text: string, m: MarketMoney): number | null {
  const n = '(\\d[\\d,]*(?:\\.\\d+)?)\\s?(M|B|million|billion)\\b';
  const x = text.match(new RegExp(m.after ? `${n}\\s?${escape(m.symbol)}` : `(?<![A-Za-z])${escape(m.symbol)}\\s?${n}`));
  return x ? Number(x[1]!.replace(/,/g, '')) * (/^b/i.test(x[2]!) ? 1e9 : 1e6) : null;
}

export interface BuySum {
  price: SharePrice;
  /** One share in US dollars, when the market uses other money: "$2.36". */
  priceUsd: string | null;
  /** With a money plan: its amount for one stock, and what that buys. */
  plan: { usd: string; local: string | null; shares: number } | null;
}

const twoDigits = (n: number) => Number(n.toPrecision(2));

/** What your amount buys: in the market's money and in shares. Null when the research states no price. */
export function buySum(r: Priced, plan: Pick<MoneyPlan, 'total'> | null): BuySum | null {
  const price = sharePrice(r);
  const m = listingFor(r.exchange).money;
  if (!price || !m) return null;
  const rate = marketRate(r);
  const abroad = m !== USD;
  const usd = plan ? perStock(plan.total) : 0;
  const local = rate ? usd / rate : 0;
  const shares = Math.floor(local / price.value);
  return {
    price,
    priceUsd: abroad && rate ? inMoney(Math.round(price.value * rate * 100) / 100, USD) : null,
    plan: usd > 0 && rate ? {
      usd: money(usd), local: abroad ? inMoney(twoDigits(local), m) : null,
      // The price has moved since: "about 210" is honest, "211" isn't.
      shares: shares > 100 ? twoDigits(shares) : shares,
    } : null,
  };
}

/** Where prices are in pence: the mistake that makes an order 100 times too big or too small. */
export function coinWarning(r: Priced): string | null {
  const m = listingFor(r.exchange).money;
  if (!m?.coin) return null;
  const v = sharePrice(r)?.value ?? 2;
  return `Prices here are in ${m.coin.name}: ${inCoins(v, m)} means ${inMoney(v, m)}. Before you type a price, look whether your broker wants ${m.coin.name} or ${m.coin.whole}. Mixing them up is a 100-times mistake.`;
}

/** The four steps, filled in with this company's details. */
export function buySteps(report: Pick<Report, 'ticker' | 'name' | 'exchange'>, plan: Pick<MoneyPlan, 'total'> | null = null): BuyStep[] {
  const l = listingFor(report.exchange);
  return [
    {
      id: 'find',
      title: `Find ${report.ticker} at your broker`,
      detail: `Search for “${report.ticker}”. Before buying, check the name says ${report.name}${l.kind === 'unknown' ? '' : l.kind === 'foreign' ? ` and the market is ${l.place === l.country ? l.place : `${l.place}, ${l.country!.replace(/^the /, '')}`}` : ` and the market says ${l.exchange}`} — different companies can share a ticker in different countries.`,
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
      title: 'Then leave it alone',
      detail: 'Your reasons are kept in My 10, and the app reminds you to check the story every few months. Turning off price alerts helps — the daily price tells you little about a 10-year idea.',
      learn: { id: 'thesis', label: 'Your reasons' },
    },
  ];
}

/** Round example prices for the gap between buyers and sellers, written the way this market writes them. */
export function spreadPrices(exchange: string): { bid: string; ask: string; middle: string; per1000: string; cost: string } {
  const m = listingFor(exchange).money ?? USD;
  const show = (v: number) => priceText(v, exchange);
  return { bid: show(EXAMPLE.bid), ask: show(EXAMPLE.ask), middle: show(10), per1000: inMoney(1000, m), cost: inMoney(spreadExample(EXAMPLE.bid, EXAMPLE.ask).costPer1000, m) };
}
export const EXAMPLE = { bid: 9.8, ask: 10.2 };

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
