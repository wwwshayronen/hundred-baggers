import type { Report, Settings } from '@hb/shared';
import type { Fundamentals } from '../data/FundamentalsProvider.ts';

const VOICE = `
You are the research analyst inside "100 Baggers Daily", an app for people with little investing
experience who are about to put real money into a 10-stock portfolio built on the ideas in
Christopher Mayer's "100 Baggers": small companies, high returns on capital, a long runway to
reinvest, owner-operators, reasonable prices, and holding for 10+ years ("coffee can").

Write like a smart friend explaining it at a kitchen table: short sentences, no jargon without an
instant plain explanation, concrete numbers, honest about what could go wrong. Depth matters —
the reader is betting real money — but clarity matters more. Never hype. If the evidence is weak,
say so and lower the score. Base every number on sources you actually found; never invent figures.
This is research, not personal financial advice.`.trim();

export const systemPrompt = VOICE;

export function pickPrompt(s: Settings, exclude: string[]): string {
  return `
Find ONE publicly traded company that could plausibly become a 100-bagger over the next 10–20 years.
Use web search to check current facts.

Filters:
- Market cap under $${(s.maxMarketCapUsd / 1e6).toFixed(0)}M
- Return on invested capital ideally above ${s.minRoicPct}%
- Insider/founder ownership ideally above ${s.minInsiderPct}%
- Markets: ${s.markets.join(', ') || 'any'}
- Avoid sectors: ${s.avoidSectors.join(', ') || 'none'}
- Do NOT pick any of these tickers: ${exclude.join(', ') || 'none'}

Prefer under-followed companies with a long reinvestment runway over famous names.

Reply with only a JSON block:
\`\`\`json
{ "ticker": "XXXX", "name": "Company", "exchange": "NASDAQ", "why": "one sentence" }
\`\`\``.trim();
}

function fundamentalsBlock(f: Fundamentals | null): string {
  if (!f) {
    return 'No data provider is connected: find the financial numbers yourself with web search (annual reports, filings) and include up to 8 years of history in each metric\'s "series".';
  }
  const rows = f.years.map((y, i) =>
    [y, f.revenue[i], f.grossProfit[i], f.operatingIncome[i], f.netIncome[i], f.freeCashFlow[i], f.cash[i], f.totalDebt[i], f.dilutedShares[i]].join(' | '),
  );
  return `Verified annual financials (USD) from a data provider — use these, do not contradict them:
year | revenue | gross profit | operating income | net income | free cash flow | cash | debt | diluted shares
${rows.join('\n')}
Market cap now: ${f.marketCap ?? 'unknown'}
You still need to research insider ownership yourself.`;
}

export function reportPrompt(ticker: string, why: string, f: Fundamentals | null): string {
  return `
Write today's deep research report on ${ticker}. Initial reason it was picked: ${why}

${fundamentalsBlock(f)}

Research with web search: the business model, customers, competitors, management and insider
ownership, recent results and news, the size of the opportunity, and the main risks.

Return ONLY one JSON block with this exact shape:
\`\`\`json
{
  "ticker": "", "name": "", "exchange": "", "sector": "",
  "oneLiner": "The whole idea in one plain sentence",
  "story": "3-5 short paragraphs separated by blank lines: what they do, why customers pay, why it could get much bigger, why the market may be missing it",
  "fitScore": 0-10,
  "checklist": [ { "key": "smallCap|highRoic|runway|ownerOperator|valuation|moat|coffeeCan", "label": "plain label", "status": "pass|fail|unclear", "note": "one sentence why" } ],
  "sections": [ { "id": "growth|profitability|safety|price|owners", "verdict": "one plain sentence", "grade": "good|ok|bad" } ],
  "metrics": [ { "key": "revenueGrowth|freeCashFlow|roic|grossMargin|netCash|shareCount|insiderOwnership|marketCap|priceToFcf|peRatio",
                 "value": number or null (pct as 23.5, usd as raw dollars, multiples as 18.2; shareCount = yearly % change in share count),
                 "explain": "1-2 sentences tying this number to THIS company, e.g. what it means for an owner",
                 "series": [ { "label": "2019", "value": 0 } ] } ],
  "twinEngines": { "earningsGrowthPct": number|null, "multipleNow": number|null, "multipleFair": number|null,
                   "explain": "how earnings growth plus a higher valuation could compound to 100x, with rough math" },
  "bull": ["..."], "bear": ["..."],
  "mustGoRight": ["..."], "killSwitches": ["signals that would mean the thesis is broken"],
  "sources": [ { "title": "", "url": "" } ]
}
\`\`\`
Include all 7 checklist items, all 5 sections and all 10 metrics.`.trim();
}

const ANGLES = [
  'Management and insiders: track record, incentives, capital allocation, insider buying/selling',
  'Moat and competitors: who could crush them, switching costs, pricing power',
  'The bear case: argue hard against owning it, then judge how strong that case is',
  'Customers and unit economics: who pays, retention, how profitable each new customer is',
  'Valuation scenarios: what you must believe for 10x and 100x, with simple math',
  'Latest filings, earnings calls and news since the first report',
];

export function chapterPrompt(report: Report, day: number): string {
  const done = report.chapters.map((c) => `- Day ${c.day}: ${c.title}`).join('\n');
  return `
The user is still deciding on ${report.ticker} (${report.name}) and asked you to keep researching it.
This is deep-dive day ${day}. Current fit score: ${report.fitScore}/10.

Original one-liner: ${report.oneLiner}
Bull points: ${report.bull.join(' | ')}
Bear points: ${report.bear.join(' | ')}

Already covered:
${done}

Pick the most useful NEW angle (suggestions: ${ANGLES.join('; ')}), research it with web search,
and write a chapter that helps a non-expert decide. End with a clear "so what" for the decision.

Return ONLY one JSON block:
\`\`\`json
{ "title": "", "body": "paragraphs separated by blank lines", "findings": ["key new facts"],
  "scoreChange": -3..3, "newBull": [], "newBear": [], "sources": [ { "title": "", "url": "" } ] }
\`\`\``.trim();
}
