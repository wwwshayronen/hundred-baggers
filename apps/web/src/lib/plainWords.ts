import type { MetricKey } from '@hb/shared';

/**
 * "Money words, in plain words": the finance terms Claude's research uses in its sentences
 * (backlog, free cash flow, OTC, dilution …), each with a short everyday meaning. Research text
 * marks the first time a word shows up in a block, and a tap explains it right there.
 *
 * Picked from what the research actually says: across the drops in research/, words like
 * "margin", "OTC", "backlog", "free cash flow" and "share count" appear again and again
 * with no explanation next to them.
 */
export interface PlainWord {
  /** Stable id (used in tests and to remember what you looked up). */
  id: string;
  /** How the sheet names it. */
  label: string;
  /**
   * Regex fragments, matched on word edges, case-insensitive. A fragment starting with `=` is an
   * acronym matched only in capitals, so "aim" or "sec" in an ordinary sentence never lights up.
   */
  match: string[];
  /** What it means, in one or two everyday sentences. */
  meaning: string;
  /** Why it matters when you read research on a small company. Never a recommendation. */
  why?: string;
  /** The longer entry in Learn → Investing words, when there is one. */
  learn?: string;
  /** The number on the Numbers tab that measures it, when there is one. */
  metric?: MetricKey;
  /**
   * Same spelling, different meaning: a hit is skipped when the text right before it matches `notBefore` (anchored
   * with `$`) or the text right after it matches `notAfter` (anchored with `^`). "About a quarter of sales" is a
   * fraction, not three months; "acquire customers" isn't buying a company.
   */
  notBefore?: RegExp;
  notAfter?: RegExp;
}

export const PLAIN_WORDS: PlainWord[] = [
  {
    id: 'revenue', label: 'Revenue', match: ['revenues?'],
    meaning: 'All the money customers paid the company for what it sold, before any costs come out. Also called sales.',
    why: 'Sales have to grow many times over for a stock to grow 100×.', metric: 'revenueGrowth',
  },
  {
    id: 'recurring', label: 'Recurring revenue', match: ['recurring revenues?', 'annual recurring revenues?', 'subscription revenues?', '=ARR'],
    meaning: 'Sales that come back on their own every month or year, like a subscription, instead of having to be won again.',
    why: 'Repeat money makes a business steadier and easier to predict.',
  },
  {
    id: 'subscription', label: 'Subscription', match: ['subscriptions?'],
    meaning: 'Customers pay a regular fee (monthly or yearly) to keep using something, instead of buying it once.',
  },
  {
    id: 'backlog', label: 'Backlog', match: ['backlogs?', 'order books?'],
    meaning: 'Work customers have already ordered and signed for, but that the company hasn’t delivered (or been paid for) yet. Also called the order book.',
    why: 'A growing backlog hints at future sales — but orders can still be delayed or cancelled.',
  },
  {
    id: 'royalty', label: 'Royalty', match: ['royalt(?:y|ies)'],
    meaning: 'A fee someone pays to use another company’s design, brand or invention — often a share of their sales.',
    why: 'Royalties cost little to earn, so most of that money tends to be profit.',
  },
  {
    id: 'licensing', label: 'Licensing', match: ['licensees?', 'licensing', 'licen[cs]e fees?'],
    meaning: 'Letting another company use your design, product or brand in return for a fee. The licensee is the one who pays.',
  },
  {
    id: 'gross-margin', label: 'Gross margin', match: ['gross margins?'],
    meaning: 'Out of every $100 of sales, how much is left after paying the direct cost of making what was sold.',
    why: 'A high margin usually means customers value it, not just that it’s cheap.', metric: 'grossMargin', learn: 'grossMargin',
  },
  {
    id: 'gross-profit', label: 'Gross profit', match: ['gross profits?'],
    meaning: 'Sales minus the direct cost of making what was sold, in dollars — before rent, salaries and other running costs.',
    metric: 'grossMargin',
  },
  {
    id: 'operating-margin', label: 'Operating margin', match: ['operating margins?', 'operating income', 'operating profits?'],
    meaning: 'What’s left from sales after all the costs of running the business (but before interest and tax). As a margin, it’s per $100 of sales.',
  },
  {
    id: 'margin', label: 'Margin', match: ['margins?', 'profit margins?', 'net margins?'],
    meaning: 'How much of each $100 of sales the company keeps as profit. A 10% margin means $10 kept from every $100 sold.',
  },
  {
    id: 'net-income', label: 'Net income', match: ['net income', 'net profits?', 'net loss(?:es)?'],
    meaning: 'The profit at the very bottom, after every cost, interest and tax. A net loss means it spent more than it made.',
  },
  {
    id: 'earnings', label: 'Earnings', match: ['earnings'],
    meaning: 'Another word for profit — usually the profit after all costs and taxes.',
    why: 'Over many years, a share price tends to follow the company’s earnings.', metric: 'peRatio',
  },
  {
    id: 'ebitda', label: 'EBITDA', match: ['=EBITDA'],
    meaning: 'Profit before interest, tax and the cost of equipment wearing out. It’s usually bigger than the profit that’s really left, which is why companies like to quote it.',
    why: 'It leaves out real costs, so cash flow is usually the more honest number.',
  },
  {
    id: 'free-cash-flow', label: 'Free cash flow', match: ['free cash flows?', 'FCF'],
    meaning: 'The cash left after paying all the bills and what it spends to keep the business running and growing — money the owners could actually take out.',
    why: 'Cash is harder to dress up than profit on paper.', metric: 'freeCashFlow', learn: 'freeCashFlow',
  },
  {
    id: 'cash-flow', label: 'Cash flow', match: ['cash flows?', 'cash burn', 'burns? cash', 'burning cash'],
    meaning: 'Money actually coming in and going out of the company over a period. “Burning cash” means more went out than came in.',
    metric: 'freeCashFlow',
  },
  {
    id: 'net-cash', label: 'Net cash', match: ['net cash', 'net debt'],
    meaning: 'Cash in the bank minus everything it owes. Net debt is the opposite: it owes more than it holds.',
    why: 'A company with net cash can get through bad years without borrowing or selling new shares.', metric: 'netCash', learn: 'netCash',
  },
  {
    id: 'credit-line', label: 'Credit line', match: ['credit lines?', 'lines? of credit', 'revolver', 'revolving credit'],
    meaning: 'A loan a bank has agreed to lend on demand, up to a limit, like an overdraft for a company.',
  },
  {
    id: 'dilution', label: 'Dilution', match: ['dilut(?:ion|ed|es|e|ing)', 'share counts?', 'issu(?:e|ed|es|ing) new shares', '(?:sells?|selling|sold) new shares'],
    meaning: 'When a company makes new shares (to raise money or pay staff), each existing share owns a smaller slice of the business. A rising share count is how you spot it.',
    why: 'Even a growing company can be a poor investment if your slice keeps shrinking.', metric: 'shareCount', learn: 'shareCount',
  },
  {
    id: 'buyback', label: 'Buyback', match: ['buybacks?', 'buy(?:s|ing)? back (?:its )?(?:own )?shares', 'bought back'],
    meaning: 'The company uses its own cash to buy its shares from the market, so each remaining share owns a bit more of it.',
  },
  {
    id: 'dividend', label: 'Dividend', match: ['dividends?', 'dividend yields?'],
    meaning: 'Cash a company pays out to its shareholders, usually every quarter or year.',
    why: 'Cash paid out can’t also be reinvested in growth. Not bad — just a different kind of company.',
  },
  {
    id: 'reinvest', label: 'Reinvesting', match: ['reinvest(?:s|ed|ing|ment)?'],
    meaning: 'Putting the profit back into the business — new factories, products or shops — instead of paying it out.',
    why: 'Profits reinvested at a high return are what make a business compound.', learn: 'compounding',
  },
  {
    id: 'roic', label: 'Return on capital', match: ['return on (?:invested )?capital', 'ROIC'],
    meaning: 'How much profit the business makes for each dollar put into it. 20% means $100 invested earns $20 a year.',
    metric: 'roic', learn: 'roic',
  },
  {
    id: 'pe', label: 'Price / earnings', match: ['P/E', 'price[- /]to[- ]earnings', 'price/earnings', 'times (?:its |the )?(?:yearly |last (?:12|twelve) months’? |annual )?(?:profits?|earnings)'],
    meaning: 'What you pay for each $1 of yearly profit. At 20×, buyers pay $20 for every $1 the company earns in a year.',
    why: 'A lower number is cheaper, but cheap companies are sometimes cheap for a reason.', metric: 'peRatio', learn: 'peRatio',
  },
  {
    id: 'market-cap', label: 'Company size (market value)', match: ['market cap(?:italization)?s?', 'market value'],
    meaning: 'The price of one share times the number of shares — what the market says the whole company is worth today.',
    metric: 'marketCap', learn: 'marketCap',
  },
  {
    id: 'guidance', label: 'Guidance', match: ['guidance', 'outlook'],
    // "The outlook for hydrogen" is the industry's prospects, not the company's own forecast.
    notAfter: /^ for\b/i,
    meaning: 'The company’s own forecast of its sales or profit for the coming months. Bosses can be too hopeful — or play it safe.',
  },
  {
    id: 'quarter', label: 'Quarter', match: ['quarters?', 'quarterly', 'Q[1-4]'],
    // A fraction, not three months: "about a quarter of sales", "insiders own about a quarter", "three-quarters of it".
    // Still three months: "in one quarter", "the last quarter of each year", "$0.30 a quarter".
    notBefore: /(?:\b(?:about|over|nearly|almost|roughly|around|under|only|just|than|own|owns|owned|hold|holds|held|by) a\s|\b(?:one|three)-)$/i,
    notAfter: /^ of (?!(?:20\d\d|each|every|fiscal|(?:the|its|this|last|that|next) (?:fiscal |financial )?year)\b)/i,
    meaning: 'Three months. Listed companies report their results every quarter; “Q3” is the third one of their year.',
  },
  {
    id: 'fiscal', label: 'Fiscal year', match: ['fiscal (?:years?|20\\d\\d)', 'FY\\s?\\d{2,4}'],
    meaning: 'The company’s own 12-month accounting year. It doesn’t always start in January.',
  },
  {
    id: 'yoy', label: 'Year over year', match: ['year[- ]over[- ]year', 'YoY'],
    meaning: 'Compared with the same period a year earlier — so seasons don’t distort the comparison.',
  },
  {
    id: 'analyst', label: 'Analyst', match: ['analysts?'],
    meaning: 'Someone at a bank or research firm who studies companies and publishes forecasts. Few or none follow most tiny companies.',
    why: 'Little coverage means the market may overlook a company — and also that fewer people double-check it.',
  },
  {
    id: 'insider', label: 'Insiders', match: ['insiders?', 'insider (?:buying|selling|ownership)'],
    meaning: 'The company’s founders, bosses and board members. When they own a lot, their money rides with yours.',
    metric: 'insiderOwnership', learn: 'owner-operator',
  },
  {
    id: 'stake', label: 'Stake', match: ['stakes?'],
    notBefore: /\b(?:high|low) $/i, notAfter: /^ (?:are|were) (?:high|low)\b/i,
    meaning: 'The part of a company someone owns, usually as a percentage of all its shares.',
  },
  {
    id: 'float', label: 'Shares that trade freely', match: ['free float', 'float', 'trade freely', 'thinly traded', 'trades? thinly'],
    meaning: 'The shares anyone can actually buy and sell, leaving out the ones founders and big owners hold on to. Few such shares means the price can jump around.',
    learn: 'spread',
  },
  {
    id: 'otc', label: 'OTC (over the counter)', match: ['=OTC(?:QX|QB)?', 'over[- ]the[- ]counter', 'pink sheets'],
    meaning: 'Shares traded outside the big stock exchanges, with lighter rules for the company. Not every broker offers them.',
    learn: 'otc',
  },
  {
    id: 'sec', label: 'SEC', match: ['=SEC'],
    meaning: 'The US Securities and Exchange Commission — the government body that sets the rules for listed companies. Their official filings are kept there.',
  },
  {
    id: 'filing', label: 'Annual report (10-K)', match: ['10-K', '10-Q', 'annual reports?', 'filings?'],
    meaning: 'The official reports a listed company must publish: a full one each year (10-K in the US) and shorter ones each quarter (10-Q).',
  },
  {
    id: 'aim', label: 'AIM', match: ['=AIM'],
    meaning: 'The London Stock Exchange’s market for smaller, younger companies, with lighter rules than the main market.',
  },
  {
    id: 'fda', label: 'FDA', match: ['=FDA'],
    meaning: 'The US Food and Drug Administration, which must approve medicines and many medical devices before they can be sold.',
    why: 'One approval or rejection can make or break a small health company.',
  },
  {
    id: 'proxy', label: 'Proxy statement', match: ['proxy(?: statements?)?'],
    // "A proxy for demand" is a stand-in, not the shareholder document.
    notAfter: /^ for\b/i,
    meaning: 'A yearly document for shareholders before their vote: who sits on the board, what bosses are paid, who owns how much.',
  },
  {
    id: 'controls', label: 'Accounting controls', match: ['accounting controls?', 'internal controls?', 'material weakness(?:es)?'],
    meaning: 'The checks that make sure a company’s numbers are recorded correctly. A “weakness” means the auditors found gaps.',
    why: 'Weak controls make the reported numbers less trustworthy until they’re fixed.',
  },
  {
    id: 'tariff', label: 'Tariff', match: ['tariffs?'],
    meaning: 'A tax a country charges on goods brought in from abroad. It can raise costs or hurt sales for companies that import or export.',
  },
  {
    id: 'regulator', label: 'Regulator', match: ['regulat(?:or|ors|ion|ions|ory)'],
    meaning: 'A government body (or its rules) that oversees an industry — what can be sold, at what price, and how.',
  },
  {
    id: 'acquisition', label: 'Acquisition', match: ['acquisitions?', 'acquir(?:e|ed|es|ing|er|ers)'],
    // Winning customers or getting a licence isn't buying a company.
    notAfter: /^ (?:(?:new|more|the|its|their) )?(?:customers?|clients?|users?|subscribers?|licen[cs]es?|land|data|skills?|talent)\b/i,
    meaning: 'Buying another company, or part of one, to grow faster than the business could on its own. An acquirer is a company that does this often.',
    why: 'Buying growth can work, but it often costs more than it brings in.',
  },
  {
    id: 'cyclical', label: 'Cyclical', match: ['cyclical', 'lumpy'],
    meaning: 'Sales and profit that rise and fall with the economy or with big one-off orders, instead of growing smoothly.',
    why: 'Profits from a good year can make the price look cheaper than it really is.',
  },
  {
    id: 'pricing-power', label: 'Pricing power', match: ['pricing power'],
    meaning: 'Being able to raise prices without losing many customers — a sign people really need or love the product.',
    learn: 'moat',
  },
  {
    id: 'moat', label: 'Moat', match: ['moats?', 'switching costs?', 'network effects?'],
    meaning: 'Something that keeps competitors away — a brand, patents, being painful to switch from, or more users making it better.',
    learn: 'moat',
  },
  {
    id: 'patent', label: 'Patent', match: ['patents?', 'patented'],
    meaning: 'A legal right, for a limited number of years, to stop others copying an invention.',
  },
  {
    id: 'concentration', label: 'Customer concentration', match: ['customer concentration', 'biggest customers?', 'largest customers?'],
    meaning: 'When a big part of sales comes from just a few customers. Losing one of them would hurt a lot.',
  },
  {
    id: 'succession', label: 'Succession', match: ['succession'],
    meaning: 'Who takes over when the founder or boss steps down — and whether that plan is clear.',
  },
];

const BY_ID = new Map(PLAIN_WORDS.map((w) => [w.id, w]));
export const plainWord = (id: string): PlainWord | undefined => BY_ID.get(id);

/** A piece of text: plain, or a money word to explain (`word` is its id, `context` the sentence it sits in). */
export type Segment = { text: string; word?: string; context?: string };

interface Pattern { re: RegExp; ids: string[] }

/** Our fragments use plain groups for readability; make them non-capturing so group n ↔ fragment n. */
const nonCapturing = (frag: string) => frag.replace(/\((?!\?)/g, '(?:');

/** One regex per case mode; longer fragments first so "gross margin" wins over "margin". */
function build(words: PlainWord[]): Pattern[] {
  const all = words.flatMap((w) => w.match.map((m) => ({ exact: m.startsWith('='), m: nonCapturing(m.replace(/^=/, '')), id: w.id })));
  return [true, false].flatMap((exact) => {
    const frags = all.filter((f) => f.exact === exact).sort((a, b) => b.m.length - a.m.length);
    if (!frags.length) return [];
    // No lookbehind (older iOS Safari can't parse it): the left word edge is checked by hand below.
    const re = new RegExp(`(?:${frags.map((f) => `(${f.m})`).join('|')})(?![\\w-])`, exact ? 'g' : 'gi');
    return [{ re, ids: frags.map((f) => f.id) }];
  });
}

const PATTERNS = build(PLAIN_WORDS);

/** Same spelling, different meaning (see `notBefore` / `notAfter`). */
function falseFriend(text: string, start: number, end: number, id: string): boolean {
  const w = BY_ID.get(id);
  if (!w) return false;
  return !!(w.notBefore?.test(text.slice(Math.max(0, start - 40), start)) || w.notAfter?.test(text.slice(end, end + 60)));
}
const WORDY = /[\w-]/;

interface Hit { start: number; end: number; id: string }

/** Every money word in `text`, left to right; where two overlap, the one that starts first (then the longer) wins. */
export function findWords(text: string): Hit[] {
  const hits: Hit[] = [];
  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    for (let m = p.re.exec(text); m; m = p.re.exec(text)) {
      if (m.index > 0 && WORDY.test(text[m.index - 1]!)) { p.re.lastIndex = m.index + 1; continue; }
      const i = m.slice(1).findIndex((g) => g !== undefined);
      const hit = { start: m.index, end: m.index + m[0].length, id: p.ids[i]! };
      if (!falseFriend(text, hit.start, hit.end, hit.id)) hits.push(hit);
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: Hit[] = [];
  for (const h of hits) if (!kept.length || h.start >= kept[kept.length - 1]!.end) kept.push(h);
  return kept;
}

/**
 * Splits a group of texts (one card: a story, a checklist, a list of risks) into segments.
 * Only the first time each word appears in the group is marked — underlining every "margin"
 * would turn the research into a wall of links. `skip` leaves out words (e.g. ones you said you know).
 */
export function markWords(texts: string[], opts: { skip?: Iterable<string> } = {}): Segment[][] {
  const seen = new Set<string>(opts.skip ?? []);
  return texts.map((text) => {
    const segs: Segment[] = [];
    let at = 0;
    for (const h of findWords(text)) {
      if (seen.has(h.id)) continue;
      seen.add(h.id);
      if (h.start > at) segs.push({ text: text.slice(at, h.start) });
      segs.push({ text: text.slice(h.start, h.end), word: h.id, context: sentenceAround(text, h.start, h.end) });
      at = h.end;
    }
    if (at < text.length || !segs.length) segs.push({ text: text.slice(at) });
    return segs;
  });
}

/** The sentence a word was found in, so the explainer can show it in its own context. */
export function sentenceAround(text: string, start: number, end: number): string {
  const before = text.slice(0, start);
  const from = Math.max(before.lastIndexOf('. '), before.lastIndexOf('\n'), before.lastIndexOf('? '), before.lastIndexOf('! '));
  const s = from < 0 ? 0 : from + (text[from] === '\n' ? 1 : 2);
  const rest = text.slice(end);
  const m = /[.!?](?=\s|$)|\n/.exec(rest);
  const e = m ? end + m.index + (m[0] === '\n' ? 0 : 1) : text.length;
  return text.slice(s, e).trim();
}

/** How many different money words a text uses (for the "n words explained" hint). */
export const countWords = (texts: string[]): number => new Set(texts.flatMap((t) => findWords(t).map((h) => h.id))).size;
