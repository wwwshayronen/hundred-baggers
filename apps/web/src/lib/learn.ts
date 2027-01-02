import type { MetricKey } from '@hb/shared';
import { GLOSSARY } from './glossary.ts';
import { findWords, PLAIN_WORDS, type PlainWord } from './plainWords.ts';

/** One word in the "Investing words" guide. */
export interface LearnTerm {
  /** Stable id, used in links: #/learn/<id>. Metric terms use their MetricKey. */
  id: string;
  /** Plain-words name, as the app shows it. */
  title: string;
  /** What professionals call it, when that differs. */
  pro?: string;
  what: string;
  good?: string;
  why: string;
  /** Extra words people might search for. */
  alsoKnownAs?: string[];
}

export interface LearnSection {
  id: string;
  title: string;
  intro: string;
  terms: LearnTerm[];
}

const metric = (key: MetricKey, title: string, alsoKnownAs: string[] = []): LearnTerm => {
  const g = GLOSSARY[key];
  return { id: key, title, pro: g.term, what: g.what, good: g.good, why: g.why100x, alsoKnownAs };
};

export const LEARN_SECTIONS: LearnSection[] = [
  {
    id: 'idea',
    title: 'The big idea',
    intro: 'Why this app looks for small companies and asks you to hold them for a long time.',
    terms: [
      {
        id: 'stock',
        title: 'Stock',
        pro: 'Share, equity',
        what: 'A small slice of a company. Own one and you own that part of the business; its price moves as people change their minds about what the company is worth.',
        why: 'Over many years a stock tends to follow how the business does. If the company grows a lot, your slice can too; if it fails, your slice can go to zero.',
      },
      {
        id: 'hundred-bagger',
        title: '100-bagger',
        what: 'A stock that ends up worth 100 times what you paid. $100 becomes $10,000. The name comes from baseball slang for a hit worth many bases.',
        good: 'Usually takes 10–25 years. Almost all of them started as small, unknown companies.',
        why: 'You don’t need many: one 100-bagger can make up for a lot of picks that go nowhere. That’s why the app shows you one small company a day.',
      },
      {
        id: 'compounding',
        title: 'Compounding',
        what: 'Growth on top of growth. If something grows 26% a year, it doubles about every 3 years — and after 20 years it’s about 100 times bigger.',
        good: 'Steady growth for many years beats a burst of fast growth that stops.',
        why: 'A 100-bagger is mostly compounding plus patience. Selling early — even with a nice profit — stops the snowball.',
        alsoKnownAs: ['compound growth', 'snowball'],
      },
      {
        id: 'twin-engines',
        title: 'The two engines',
        pro: 'Earnings growth + multiple expansion',
        what: 'A stock price can rise for two reasons: the business earns more, and investors become willing to pay more for each dollar it earns.',
        good: 'Best case: a small, cheap company that grows a lot and becomes popular.',
        why: 'When both engines run together they multiply: profits up 20× and the price paid per dollar of profit up 5× gives a 100× stock.',
        alsoKnownAs: ['multiple expansion', 'twin engines', 'valuation'],
      },
      {
        id: 'owner-operator',
        title: 'Owner-operator',
        what: 'A company still run by the founder or a big shareholder — someone who owns a large slice and works there.',
        good: 'Insiders owning 15% or more, and buying more shares with their own money.',
        why: 'People who get rich only when the shares go up tend to think in decades and avoid wasting money.',
        alsoKnownAs: ['founder-led', 'skin in the game'],
      },
      {
        id: 'moat',
        title: 'Moat',
        pro: 'Competitive advantage',
        what: 'Whatever makes it hard for rivals to steal a company’s customers: a loved brand, a network, a hard-to-switch product, a cost edge.',
        good: 'High margins and returns on capital that stay high for years are the footprints of a moat.',
        why: 'Without a moat, high profits attract copycats and get competed away long before a stock can grow 100×.',
        alsoKnownAs: ['competitive advantage', 'edge'],
      },
      {
        id: 'coffee-can',
        title: 'Coffee-can investing',
        what: 'Buy a handful of good companies and leave them alone for 10 years, as if you’d buried them in a coffee can.',
        good: 'Check the story every few months; ignore the daily price.',
        why: 'Most people miss 100-baggers by selling too soon, not by failing to find them. Doing less is often the hard part.',
        alsoKnownAs: ['buy and hold', 'long term'],
      },
    ],
  },
  {
    id: 'numbers',
    title: 'The numbers in each report',
    intro: 'The same ten numbers appear in every report. Tap ⓘ on a report to see them for that company.',
    terms: [
      metric('revenueGrowth', 'Sales growth per year', ['revenue', 'sales', 'growth', 'CAGR']),
      metric('freeCashFlow', 'Free cash flow', ['FCF', 'cash']),
      metric('roic', 'Return on capital', ['ROIC', 'ROCE', 'return on invested capital']),
      metric('grossMargin', 'Gross margin', ['margin', 'profitability']),
      metric('netCash', 'Cash minus debt', ['net cash', 'debt', 'balance sheet']),
      metric('shareCount', 'Share dilution', ['dilution', 'buybacks', 'number of shares']),
      metric('insiderOwnership', 'Owned by insiders', ['insiders', 'founders', 'management']),
      metric('marketCap', 'Company size', ['market cap', 'small cap', 'micro cap', 'size']),
      metric('priceToFcf', 'Price / free cash flow', ['P/FCF', 'valuation', 'multiple']),
      metric('peRatio', 'Price / earnings', ['P/E', 'PE ratio', 'earnings', 'valuation', 'multiple']),
    ],
  },
  {
    id: 'risk',
    title: 'Risk & staying calm',
    intro: 'Small companies swing a lot. These words help you hold on — or know when not to.',
    terms: [
      {
        id: 'drawdown',
        title: 'Drawdown',
        what: 'How far a stock falls from its highest point before recovering. A 50% drawdown means $10,000 became $5,000 for a while.',
        good: 'Expect drops of 50% or more along the way, even in a future 100-bagger.',
        why: 'Almost every 100-bagger had several scary falls. If the business story is still true, a falling price is not a reason to sell on its own.',
        alsoKnownAs: ['crash', 'drop', 'volatility'],
      },
      {
        id: 'diversification',
        title: 'Spreading your bets',
        pro: 'Diversification',
        what: 'Owning several different companies, in different industries, so one disaster doesn’t sink everything.',
        good: 'About 10 holdings, no more than a few in the same industry. That’s why the app gives you “My 10”.',
        why: 'Most small companies won’t make it. Spreading out gives the few big winners room to carry the rest.',
        alsoKnownAs: ['diversify', 'portfolio', 'concentration'],
      },
      {
        id: 'thesis',
        title: 'Your reasons',
        pro: 'Investment thesis',
        what: 'A few sentences on why you bought: what the company has to keep doing for the investment to work.',
        good: 'Specific and checkable: “keeps growing sales 20%+ while staying debt-free”, not “it’s a good company”.',
        why: 'Writing it down lets you judge the business, not the price. If the story breaks, you sell for a reason; if not, you hold.',
        alsoKnownAs: ['thesis', 'why I bought'],
      },
      {
        id: 'survivorship',
        title: 'Most picks won’t make it',
        pro: 'Survivorship bias',
        what: 'We only hear about the companies that became huge, not the many similar-looking ones that faded away.',
        good: 'Assume most of your picks will be average or lose money. Invest only money you won’t need for 10+ years.',
        why: 'Stories of famous 100-baggers make it look easy. Being honest about the odds keeps your bets sized sensibly.',
        alsoKnownAs: ['survivor bias', 'odds', 'failure'],
      },
    ],
  },
  {
    id: 'buying',
    title: 'Buying a stock',
    intro: 'The app never trades for you. These are the words you’ll meet at your broker.',
    terms: [
      {
        id: 'limit-order',
        title: 'Limit order',
        pro: 'Limit order vs market order',
        what: 'An order that says the most you’ll pay per share. A “market” order buys right away at whatever price sellers are asking at that moment.',
        good: 'For small companies, always use a limit order, set at or just above the latest price.',
        why: 'Small companies trade few shares a day. A market order can fill several percent above the price you saw — a cost you pay before the company has done anything.',
        alsoKnownAs: ['market order', 'order type', 'buy', 'broker'],
      },
      {
        id: 'spread',
        title: 'The gap between buyers and sellers',
        pro: 'Bid–ask spread',
        what: 'At any moment, buyers offer one price (the bid) and sellers ask a slightly higher one (the ask). The difference is the spread.',
        good: 'Under 1% is normal for well-known stocks. Small companies can have 2–5% or more.',
        why: 'When you buy at the ask and later sell at the bid, the spread is a hidden cost. A limit order and patience keep it small.',
        alsoKnownAs: ['bid', 'ask', 'liquidity', 'trading cost'],
      },
      {
        id: 'otc',
        title: 'Over the counter',
        pro: 'OTC markets (OTCQX, OTCQB, Pink)',
        what: 'Shares traded directly between brokers instead of on a main exchange like the NASDAQ. Many tiny or foreign companies trade this way.',
        good: 'OTCQX is the strictest tier; “Pink” has the lightest rules. Check your broker offers it.',
        why: 'Some future 100-baggers start here, but there are fewer reporting rules and fewer daily trades — so prices jump more and the research’s sources matter even more.',
        alsoKnownAs: ['OTCQX', 'OTCQB', 'pink sheets', 'OTC'],
      },
    ],
  },
  {
    id: 'app',
    title: 'Words used in this app',
    intro: 'How to read the scores and labels on each report.',
    terms: [
      {
        id: 'fit-score',
        title: '100× fit score',
        what: 'Claude’s overall 0–10 rating of how much a company looks like an early 100-bagger: small, growing, profitable, safe, fairly priced and run by owners.',
        good: '8+ is a rare fit, 7+ a good fit, 5+ a partial fit; under 5 is a weak fit — several important pieces are missing.',
        why: 'It’s a quick way to compare picks — but it’s an opinion, not a promise. Tap the score on any report to see what lifts it and what holds it back, so you can check it yourself.',
        alsoKnownAs: ['fit', 'score', 'rating'],
      },
      {
        id: 'grades',
        title: 'Strong / Okay / Weak',
        what: 'The grade next to each number. It compares the number with simple rules of thumb for 100-bagger hunting — for example, return on capital of 15%+ is Strong.',
        good: 'Mostly Strong, with a few Okay, is a good sign. One Weak isn’t a deal-breaker if you understand why.',
        why: 'Raw numbers mean little on their own. The grade tells you whether a number helps or hurts the 100-bagger case.',
        alsoKnownAs: ['grade', 'strong', 'okay', 'weak'],
      },
      {
        id: 'checklist',
        title: '100-bagger checklist',
        what: 'Seven yes/no questions every report answers, like “Small company (under $1B)”, “Hard to copy” and “Could you hold it 10+ years?”. Each one passes, fails or is unclear.',
        good: '5 or more passes out of 7 is promising.',
        why: 'It sums up the research the way the 100 Baggers study did: the winners shared a few simple traits.',
        alsoKnownAs: ['checks', 'passes'],
      },
      {
        id: 'deep-dive',
        title: 'Deep dive',
        what: 'When you tap “Not sure yet — keep researching”, the next daily research brings you a new chapter on that company instead of a new pick, each time from a fresh angle: the bosses, the competition, the strongest case against it, the latest news. It goes on every day until you add the stock, watch it or pass. Then new picks come back.',
        why: 'Good decisions take more than one look. Each deep dive can move the fit score up or down as Claude learns more.',
        alsoKnownAs: ['keep researching', 'researching'],
      },
    ],
  },
];

export const ALL_TERMS: LearnTerm[] = LEARN_SECTIONS.flatMap((s) => s.terms);

export function findTerm(id: string | undefined): LearnTerm | undefined {
  return id ? ALL_TERMS.find((t) => t.id === id) : undefined;
}

/** A word you can look up: a longer entry of the guide, or a shorter one for a money word the research uses. */
export type LookUpWord = Omit<LearnTerm, 'why'> & { why?: string };

/** The longer entry that explains the very same thing ("Dilution" in the research is "Share dilution" here), if any. */
const guideEntry = (w: PlainWord): string | undefined => (w.learn && (w.learn === w.metric || w.learn === w.id) ? w.learn : undefined);

/** The money words Claude's research uses that the guide above doesn't already cover, by name. */
export const RESEARCH_WORDS: LookUpWord[] = PLAIN_WORDS.filter((w) => !guideEntry(w))
  .map((w) => ({ id: w.id, title: w.label, what: w.meaning, why: w.why }))
  .sort((a, b) => a.title.localeCompare(b.title, 'en'));

const ALL_WORDS: LookUpWord[] = [...ALL_TERMS, ...RESEARCH_WORDS];
export const WORD_COUNT = ALL_WORDS.length;

/** What #/learn/<id> opens: a guide entry or a money word. */
export const findLearnWord = (id: string | undefined): LookUpWord | undefined => (id ? ALL_WORDS.find((w) => w.id === id) : undefined);

/** Lowercase, no accents or quotes, one space between words. "/", "-" and "&" stay: "P/E", "10-K". */
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9/&-]+/g, ' ').trim();
const loose = (s: string) => s.replace(/[/-]+/g, ' ').replace(/\s+/g, ' ').trim();
const searchable = (parts: (string | undefined)[]) => { const t = norm(parts.filter(Boolean).join(' ')); return ` ${t} ${loose(t)}`; };

const INDEX = ALL_WORDS.map((w) => {
  const labels = PLAIN_WORDS.filter((p) => guideEntry(p) === w.id).map((p) => p.label);
  return { w, title: norm(w.title), names: searchable([w.title, w.pro, ...(w.alsoKnownAs ?? []), ...labels]), text: searchable([w.what]) };
});

export interface LookUp {
  /** Words called that (or whose name has it), best match first. */
  named: LookUpWord[];
  /** Other words whose explanation uses it. */
  mentioned: LookUpWord[];
}

/**
 * Look a word up the way it's written in the research ("diluted", "10-K", "ebitda"), by the start of a name ("backl"),
 * or in a question ("what is a dividend?"). Words only match from their start, so "sec" isn't found inside "second".
 */
export function lookUp(query: string): LookUp {
  const q = norm(query);
  if (!q) return { named: [], mentioned: [] };
  // Acronyms only count in capitals in the research; typed on a phone, "aim" means AIM.
  const exact = new Set([query, query.toUpperCase()].flatMap((t) => findWords(t)).map((h) => {
    const p = PLAIN_WORDS.find((w) => w.id === h.id)!;
    return guideEntry(p) ?? p.id;
  }));
  const search = (text: string): LookUp => {
    const words = text.split(' ').filter(Boolean);
    const has = (hay: string) => words.length > 0 && words.every((x) => hay.includes(` ${x}`));
    const named = INDEX.filter((e) => exact.has(e.w.id) || has(e.names));
    const rank = (e: (typeof INDEX)[number]) => (e.title === text ? 0 : exact.has(e.w.id) ? 1 : e.title.startsWith(text) ? 2 : 3);
    return {
      named: named.sort((a, b) => rank(a) - rank(b)).map((e) => e.w),
      mentioned: INDEX.filter((e) => !named.includes(e) && has(e.text)).map((e) => e.w),
    };
  };
  // As typed, then without dashes, then without a plural s.
  let found = search(q);
  for (const again of [loose(q), q.replace(/s$/, '')]) {
    if (found.named.length || found.mentioned.length) break;
    found = search(again);
  }
  return found;
}
