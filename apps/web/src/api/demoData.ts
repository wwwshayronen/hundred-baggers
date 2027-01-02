import { METRIC_META, SECTION_TITLES, type TipRequest, type Chapter, type DigAngle, type Metric, type MetricKey, type Report, type SectionId } from '@hb/shared';
import type { PortfolioItem, ReportSummary } from './types.ts';
import { traitFacts, type TraitFacts } from '../lib/findTraits.ts';

/** Entirely fictional company used for the demo / offline preview. */
const years = ['2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025'];
const s = (vals: number[]) => vals.map((value, i) => ({ label: years[i]!, value }));

const m = (key: MetricKey, value: number | null, grade: Metric['grade'], explain: string, series?: number[], source: Metric['source'] = 'data-provider'): Metric => ({
  key, label: METRIC_META[key].label, unit: METRIC_META[key].unit, value, grade, explain,
  series: series ? s(series) : undefined, source,
});

const metrics: Metric[] = [
  m('revenueGrowth', 31.4, 'good', 'Sales went from $21M to $142M in seven years. Most of it came from existing customers buying more, which is the healthiest kind of growth.', [21e6, 27e6, 36e6, 49e6, 66e6, 88e6, 113e6, 142e6]),
  m('freeCashFlow', 24e6, 'good', 'It turned cash-positive in 2021 and now keeps $17 of every $100 of sales as spare cash — without borrowing.', [-6e6, -4e6, -1e6, 3e6, 7e6, 12e6, 18e6, 24e6]),
  m('roic', 27.5, 'good', 'Every $100 Northwind reinvests earns about $27 a year. That is the compounding engine Mayer looks for.', [-8, -4, 2, 9, 15, 20, 24, 27.5]),
  m('grossMargin', 71.2, 'good', 'Its software costs little to deliver, so $71 of each $100 sale is left after direct costs.', [62, 64, 66, 67, 68, 69, 70, 71.2]),
  m('netCash', 61e6, 'good', '$61M more cash than debt — about 2.5 years of free cash flow in the bank. It can survive a bad recession.', [12e6, 8e6, 30e6, 28e6, 35e6, 44e6, 52e6, 61e6]),
  m('shareCount', 2.1, 'ok', 'Shares grow ~2% a year, mostly stock pay for engineers. Acceptable, but watch it.', [38, 39, 40, 41, 42, 42.8, 43.6, 44.5]),
  m('insiderOwnership', 22, 'good', 'The two founders still own 22% and have not sold a share since the IPO.', undefined, 'web-research'),
  m('marketCap', 640e6, 'good', 'At $640M, a 100× outcome would mean a $64B company — big, but companies in this space have reached that.'),
  m('priceToFcf', 26.7, 'ok', 'You pay about 27 years of today’s free cash flow. Not cheap, but cash flow is growing ~35% a year.'),
  m('peRatio', 38.1, 'ok', 'Profit is still small versus sales, so P/E looks high. Free cash flow is the better yardstick here.'),
];

const verdicts: Record<SectionId, [string, Metric['grade']]> = {
  growth: ['Yes — sales have grown ~31% a year for seven years.', 'good'],
  profitability: ['Yes — high margins and strong, rising cash flow.', 'good'],
  safety: ['Very safe: lots of cash, no real debt. Small dilution.', 'good'],
  price: ['Fair, not cheap. You pay for quality.', 'ok'],
  owners: ['Founders own 22% and still run it.', 'good'],
};

export const demoReport: Report = {
  id: 'demo-nwnd',
  createdAt: new Date().toISOString(),
  ticker: 'NWND',
  name: 'Northwind Labs',
  exchange: 'DEMO',
  sector: 'Software for logistics',
  whatTheyDo: 'Makes an app that tells small trucking companies which roads each truck should take, and charges them a monthly fee per truck.',
  oneLiner: 'Small software company that helps regional trucking firms plan routes — loved by customers, cash-rich, and still tiny versus its market.',
  story:
    'Northwind sells route-planning software to small and mid-size trucking companies — the 90% of the industry that the big vendors ignore. Two friends who had run a 30-truck company started it in 2012, because nothing on the market was built for a fleet that size. A dispatcher types in the day’s deliveries, and the app tells each driver which roads to take and when to stop for fuel. About 4,000 fleets use it today, nearly all of them in the United States.\n\n' +
    'Why customers pay: a better route saves fuel and hours on every trip, so the app usually pays for itself within a few months. Once a fleet runs its daily operations on Northwind, switching is painful, so customers stay and buy more modules. Last year, existing customers spent 24% more than the year before. Almost all of it is subscription revenue: gross margin is about 71%, and $17 of every $100 of sales ends up as free cash flow.\n\n' +
    'Why it could get much bigger: it serves about 4% of its target market today. The company is adding tools those same fleets already pay someone else for, starting with fuel cards, which are about 5% of sales. If it keeps growing 25–30% a year for a decade and the market values it like peers, the stock could rise 20–40×. Reaching 100× needs that second product line to become as big as the first.\n\n' +
    'Why the market may be missing it: it is tiny, covered by only one analyst, and its customers are unglamorous. Big funds can’t buy much of a $640M company without moving the price, so most never look.\n\n' +
    'The biggest worry: its customers are small trucking firms, and they are the first to cut costs when freight slows down. In the 2023 slump new sign-ups fell by a third for two quarters. A big vendor could also build a cheap version for small fleets; one tested a “lite” plan in Texas this year. Northwind has $120M in cash and no debt, so it could ride out a bad patch, but the price already assumes growth stays near 30%.',
  fitScore: 7.4,
  checklist: [
    { key: 'smallCap', label: 'Small company (under $1B)', status: 'pass', note: 'Worth $640M today.' },
    { key: 'highRoic', label: 'Earns a lot on its money', status: 'pass', note: 'Return on capital ~27%.' },
    { key: 'runway', label: 'Long runway to grow', status: 'pass', note: 'Only ~4% of its market so far.' },
    { key: 'ownerOperator', label: 'Founders run it and own a lot', status: 'pass', note: 'Founders own 22%.' },
    { key: 'valuation', label: 'Reasonable price', status: 'unclear', note: '27× free cash flow is fair, not a bargain.' },
    { key: 'moat', label: 'Hard to copy', status: 'unclear', note: 'High switching costs, but a big vendor could target small fleets.' },
    { key: 'coffeeCan', label: 'Could you hold it 10+ years?', status: 'pass', note: 'Recurring revenue and a clean balance sheet.' },
  ],
  sections: (Object.keys(SECTION_TITLES) as SectionId[]).map((id) => ({
    id, title: SECTION_TITLES[id], verdict: verdicts[id][0], grade: verdicts[id][1],
    metrics: metrics.filter((x) => METRIC_META[x.key].section === id),
  })),
  twinEngines: {
    earningsGrowthPct: 30, multipleNow: 26.7, multipleFair: 35,
    explain: 'If cash flow grows 30% a year for 12 years it becomes ~23× bigger. If the market also pays 35× instead of 27×, that adds ~1.3×. Together ≈ 30× — so 100× needs the fuel-card business to work too.',
  },
  priceHistory: Array.from({ length: 60 }, (_, i) => ({
    label: `${2021 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
    value: Math.round((8 + i * 0.22 + Math.sin(i / 3.5) * 1.6 + Math.sin(i / 9) * 2.4) * 100) / 100,
  })),
  bull: ['Customers rarely leave and keep buying more', 'Fuel cards could double what each customer spends', 'Founders own 22% and think long-term'],
  bear: ['A large vendor could launch a cheap “lite” product', 'Trucking recessions slow new sign-ups', 'Only one analyst covers it — less scrutiny of the numbers'],
  mustGoRight: ['Keep growing 25%+ for 10 years', 'Fuel cards reach 20% of sales by 2030', 'Founders stay in charge'],
  killSwitches: ['Customers leaving rises above 10% a year', 'Founders sell large stakes', 'Growth drops below 15% for two years'],
  sources: [
    { title: 'Demo data — Northwind Labs is a fictional company', url: 'https://example.com' },
    { title: 'FY2025 annual report (fictional)', url: 'https://investors.example.com/annual-report-2025' },
    { title: 'Q3 2026 results press release (fictional)', url: 'https://news.example.org/northwind-q3-2026' },
    { title: 'Ownership and insider trades (fictional)', url: 'https://www.example.net/nwnd/ownership' },
  ],
  chapters: [
    { day: 1, date: new Date().toISOString().slice(0, 10), title: 'Why Claude picked it', body: 'High returns on capital, founder-led, and still under $1B.', findings: [], scoreChange: 0 },
  ],
  status: 'new',
};

/** A second fictional company with full research, so "Compare" has something to compare against. */
const tideMetrics: Metric[] = [
  m('revenueGrowth', 18.2, 'ok', 'Sales grew from $48M to $155M in seven years — steady, but slower than it used to be.', [48e6, 57e6, 69e6, 82e6, 98e6, 116e6, 136e6, 155e6]),
  m('freeCashFlow', 31e6, 'good', 'Keeps about $20 of every $100 of sales as spare cash, and that has grown every year since 2019.', [2e6, 5e6, 9e6, 13e6, 17e6, 22e6, 27e6, 31e6]),
  m('roic', 19.4, 'good', 'Every $100 reinvested earns about $19 a year — good, a notch below Northwind.', [6, 9, 12, 14, 16, 17, 18.5, 19.4]),
  m('grossMargin', 64.8, 'good', 'About $65 of each $100 sale is left after the cost of serving customers.', [58, 60, 61, 62, 63, 64, 64.5, 64.8]),
  m('netCash', -42e6, 'ok', 'It owes $42M more than it holds in cash, from buying a competitor in 2023. Manageable: under 1.5 years of cash flow.', [20e6, 25e6, 31e6, 38e6, 44e6, -70e6, -55e6, -42e6]),
  m('shareCount', 0.6, 'good', 'Barely issues new shares — your slice of the company stays the same size.', [30, 30.2, 30.3, 30.5, 30.6, 30.8, 31, 31.2]),
  m('insiderOwnership', 9, 'ok', 'Managers own 9%. The founder retired in 2022 and sold part of his stake.', undefined, 'web-research'),
  m('marketCap', 910e6, 'good', 'At $910M it is still small, but a 100× outcome would need a $91B company.'),
  m('priceToFcf', 29.4, 'ok', 'You pay about 29 years of today’s free cash flow — similar to Northwind, for slower growth.'),
  m('peRatio', 34.5, 'ok', 'Profit is solid, so the P/E is fairer than it looks for most small software firms.'),
];
const tideVerdicts: Record<SectionId, [string, Metric['grade']]> = {
  growth: ['Steady — sales grow ~18% a year, slowing a little.', 'ok'],
  profitability: ['Yes — high margins and rising cash flow.', 'good'],
  safety: ['Some debt from an acquisition, but cash flow covers it.', 'ok'],
  price: ['Fair, not cheap.', 'ok'],
  owners: ['Managers own 9%; the founder has stepped back.', 'ok'],
};

export const demoTide: Report = {
  ...demoReport,
  id: 'd4',
  // Researched (after your tip) a little before you bought it six months ago; the deep dives are recent.
  createdAt: new Date(Date.now() - 182 * 864e5).toISOString(),
  ticker: 'TIDE',
  name: 'Tidewater Analytics',
  sector: 'Data for ports and shipping',
  whatTheyDo: 'Sells software that shows ports and shipping companies where every container is and when it will arrive, for a yearly subscription.',
  oneLiner: 'Profitable data company for ports — steady growth and strong cash flow, but slower and a bit more indebted than it used to be.',
  story:
    'Tidewater tracks containers across 41 ports and sells that view to the ports, shipping lines and freight forwarders that need it.\n\n' +
    'Its data gets better as more ports join, which makes it hard for a newcomer to catch up. In 2023 it borrowed to buy its closest rival.\n\n' +
    'Growth has slowed from 25% to about 18% a year. Reaching 100× would need both a return to faster growth and a much larger market.',
  fitScore: 8.2,
  twinEngines: {
    earningsGrowthPct: 18, multipleNow: 29.4, multipleFair: 25,
    explain: 'If cash flow grows 18% a year for 12 years it becomes ~7× bigger. If the market pays 25× instead of 29× today, that takes away ~15%. Together ≈ 6× — so 100× needs growth to speed up again.',
  },
  checklist: [
    { key: 'smallCap', label: 'Small company (under $1B)', status: 'pass', note: 'Worth $910M today.' },
    { key: 'highRoic', label: 'Earns a lot on its money', status: 'pass', note: 'Return on capital ~19%.' },
    { key: 'runway', label: 'Long runway to grow', status: 'unclear', note: 'Already in most large ports.' },
    { key: 'ownerOperator', label: 'Founders run it and own a lot', status: 'fail', note: 'Founder retired; managers own 9%.' },
    { key: 'valuation', label: 'Reasonable price', status: 'unclear', note: '29× free cash flow.' },
    { key: 'moat', label: 'Hard to copy', status: 'pass', note: 'More ports → better data → more ports.' },
    { key: 'coffeeCan', label: 'Could you hold it 10+ years?', status: 'pass', note: 'Subscriptions and essential data.' },
  ],
  sections: (Object.keys(SECTION_TITLES) as SectionId[]).map((id) => ({
    id, title: SECTION_TITLES[id], verdict: tideVerdicts[id][0], grade: tideVerdicts[id][1],
    metrics: tideMetrics.filter((x) => METRIC_META[x.key].section === id),
  })),
  mustGoRight: ['Growth climbs back above 20% a year', 'Pays down the acquisition debt by 2028', 'Wins airports and rail yards, not just ports'],
  killSwitches: ['Growth stays under 15% for two years', 'Takes on new debt for another big purchase', 'A large shipping line builds its own tracker'],
  bull: ['Network effect: each new port improves the data', 'Very little share dilution', 'Strong, growing cash flow'],
  bear: ['Growth is slowing', 'Debt from the 2023 acquisition', 'Founder has stepped back'],
  sources: [{ title: 'Demo data — Tidewater Analytics is a fictional company', url: 'https://example.com' }],
  chapters: [
    { day: 1, date: new Date(Date.now() - 182 * 864e5).toISOString().slice(0, 10), title: 'Why Claude picked it', body: 'Strong cash flow and a data network that is hard to copy.', findings: [], scoreChange: 0 },
    { day: 2, date: new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10), title: 'Moat & competitors: can anyone copy the port data?',
      angle: 'moat', answer: 'Not soon. Its data covers 41 ports and a rival would need years of history to match it; the bigger risk is a shipping line building its own tracker.',
      body: 'Tidewater’s edge is its data: every port that joins adds ship and container movements that make its arrival predictions sharper for every other customer. A rival starting today would need years of history to match it.\n\nThe two big shipping software firms both sell tracking, but as an add-on. Port managers interviewed in trade press say they switch only when a contract ends — and Tidewater’s contracts run 3–5 years.',
      findings: ['Covers 41 ports, up from 12 in 2021 — no rival covers more than 15', 'Customers renew 96 of every 100 dollars of contracts', 'Biggest risk to the moat: a shipping line building its own tracker'], scoreChange: 0.6 },
    { day: 3, date: new Date(Date.now() - 1 * 864e5).toISOString().slice(0, 10), title: 'The bear case, argued hard',
      angle: 'bear', answer: 'The worst case is growth stuck in the low teens: the moat holds, but the price already expects faster growth, so the stock could go nowhere for years.',
      body: 'Growth has slowed from 25% to 18% a year, and part of recent growth came from the 2023 acquisition, not new customers. Strip that out and the core business grew about 14% last year.\n\nSo what: the moat looks real, but the price assumes growth picks up again. If it stays in the low teens, the stock could go nowhere for years.',
      findings: ['Organic growth (without the acquisition) was ~14% last year', 'Debt is paid down on schedule: $42M left, from $70M', 'The founder still chairs the board but sold a third of his shares in 2022'], scoreChange: -0.2 },
  ],
  status: 'added',
};

const quilVerdicts: Record<SectionId, [string, Metric['grade']]> = {
  growth: ['Good — sales grew about 24% last year.', 'good'],
  profitability: ['Yes, but margins are starting to slip.', 'good'],
  safety: ['Little debt, a thin cash cushion.', 'ok'],
  price: ['Fair for the growth, if it lasts.', 'ok'],
  owners: ['The founder runs it and owns 16%.', 'good'],
};
const quilMetrics: Metric[] = [
  m('revenueGrowth', 24, 'good', 'Sales grew about 24% last year, mostly from new salons signing up.'),
  m('freeCashFlow', 6e6, 'ok', 'It keeps about $8 of every $100 of sales as spare cash.'),
  m('grossMargin', 48, 'ok', 'About $48 of each $100 sale is left after direct costs, down from $52 two years ago.'),
  m('netCash', 9e6, 'ok', 'It holds $9M more cash than debt, a thin cushion for a company this size.'),
  m('insiderOwnership', 16, 'good', 'The founder owns 16% and still runs the company.', undefined, 'web-research'),
  m('marketCap', 210e6, 'good', 'At $210M it is small enough to have plenty of room to grow.'),
  m('priceToFcf', 35, 'ok', 'You pay about 35 years of today’s free cash flow.'),
];

/** The demo's pick you never decided on, so "Go through them" has something real to show. */
export const demoQuil: Report = {
  ...demoReport,
  id: 'd5',
  createdAt: new Date(Date.now() - 4 * 864e5).toISOString(),
  ticker: 'QUIL',
  name: 'Quill Payments',
  exchange: 'OTCQX',
  sector: 'Payments for small shops',
  whatTheyDo: 'Gives hair salons a card reader and an app for bookings and invoices, and keeps a small cut of every payment.',
  oneLiner: 'Card readers and invoicing for hair salons — sticky customers, but big rivals are cutting prices.',
  story:
    'Quill sells one box that takes card payments, books appointments and sends invoices for hair salons.\n\n' +
    'Once a salon’s bookings and customer list live in Quill, moving is a chore, so few leave.\n\n' +
    'The worry is price: the big payment companies are cutting their fees, and Quill has had to follow.',
  fitScore: 5.6,
  twinEngines: { earningsGrowthPct: 20, multipleNow: 35, multipleFair: 25, explain: 'If cash flow grows 20% a year for 12 years it becomes ~9× bigger. If the market pays 25× instead of 35×, that takes away ~30%. Together ≈ 6×.' },
  checklist: [
    { key: 'smallCap', label: 'Small company (under $1B)', status: 'pass', note: 'Worth $210M today.' },
    { key: 'highRoic', label: 'Earns a lot on its money', status: 'pass', note: 'It needs little equipment to add a salon.' },
    { key: 'runway', label: 'Long runway to grow', status: 'pass', note: 'In about 3% of salons so far.' },
    { key: 'ownerOperator', label: 'Founders run it and own a lot', status: 'pass', note: 'Founder owns 16%.' },
    { key: 'valuation', label: 'Reasonable price', status: 'pass', note: 'Fair if growth holds.' },
    { key: 'moat', label: 'Hard to copy', status: 'unclear', note: 'Salons rarely switch, but rivals can undercut it.' },
    { key: 'coffeeCan', label: 'Could you hold it 10+ years?', status: 'unclear', note: 'Depends on the price war.' },
  ],
  sections: (Object.keys(SECTION_TITLES) as SectionId[]).map((id) => ({
    id, title: SECTION_TITLES[id], verdict: quilVerdicts[id][0], grade: quilVerdicts[id][1],
    metrics: quilMetrics.filter((x) => METRIC_META[x.key].section === id),
  })),
  mustGoRight: ['Keeps its fees steady while rivals cut theirs', 'Moves beyond hair salons', 'Stays profitable while it grows'],
  killSwitches: ['Gross margin falls below 40%', 'Salons start leaving for a cheaper reader'],
  bull: ['Bookings, invoices and payments live in one app, so salons rarely leave', 'In only about 3% of salons so far', 'The founder still runs it and owns 16%'],
  bear: ['Big payment companies are cutting fees, and Quill has had to follow', 'A thin cash cushion if growth slows', 'Everything depends on one kind of shop'],
  sources: [{ title: 'Demo data — Quill Payments is a fictional company', url: 'https://example.com' }],
  chapters: [
    { day: 1, date: new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10), title: 'Why Claude picked it', body: 'Small, founder-run and hard to leave once a salon is set up.', findings: [], scoreChange: 0 },
  ],
  status: 'new',
};

const koraMetrics: Metric[] = [
  m('revenueGrowth', 26.4, 'good', 'Sales reached £62.5M last year, up from £15.6M in 2020. Bars are yearly sales converted at about $1.28 per £.', [10e6, 14e6, 20e6, 27e6, 36e6, 48e6, 63.3e6, 80e6], 'web-research'),
  m('freeCashFlow', 4.6e6, 'ok', 'It kept about £3.6M of spare cash last year, about £6 of every £100 of sales. Converted at about $1.28 per £.', [-2e6, -1.5e6, -1e6, 0.4e6, 1.2e6, 2.3e6, 3.6e6, 4.6e6], 'web-research'),
  m('roic', 16, 'good', 'For every £100 tied up in the business it earns about £16 a year.', undefined, 'web-research'),
  m('grossMargin', 31, 'bad', 'Keeps about £31 of every £100 of sales after ingredients and packing. Snack bars are easy to copy, so it can’t charge much more.', undefined, 'web-research'),
  m('netCash', 10.9e6, 'good', 'About £8.5M more cash than debt, enough for more than two bad years. Converted at about $1.28 per £.', undefined, 'web-research'),
  m('insiderOwnership', 31, 'good', 'The two founders still own 31% and run the company.', undefined, 'web-research'),
  m('marketCap', 190e6, 'good', 'The whole company is valued at about £148M (about $190M) at 212p a share.', undefined, 'web-research'),
  m('priceToFcf', 41.3, 'bad', 'You pay about £41 for every £1 of yearly spare cash. That already expects years of fast growth.', undefined, 'web-research'),
];
const koraVerdicts: Record<SectionId, [string, Metric['grade']]> = {
  growth: ['Yes — sales went from £15.6M to £62.5M in five years.', 'good'],
  profitability: ['A little: about £6 of every £100 of sales is left as spare cash.', 'ok'],
  safety: ['Yes — £8.5M more cash than debt.', 'good'],
  price: ['Expensive for a snack maker.', 'bad'],
  owners: ['The founders own 31% and run it.', 'good'],
};

/** A fictional company that reports in pounds, like many of the real picks: text in £, big numbers in dollars. */
export const demoKora: Report = {
  ...demoReport,
  id: 'd3',
  createdAt: new Date(Date.now() - 74 * 864e5).toISOString(),
  ticker: 'KORA',
  name: 'Kora Biofoods',
  exchange: 'LSE AIM',
  sector: 'Packaged foods',
  whatTheyDo: 'Makes high-protein snack bars and sells them to gyms and grocery chains in Britain.',
  oneLiner: 'Makes high-protein snacks for gyms and grocery chains — popular brand, thin margins, founder-run.',
  story:
    'Kora makes protein bars that sell in 2,100 British gyms and four grocery chains. Sales were £62.5M last year.\n\n' +
    'Gym-goers ask for it by name, and the founders have opened one new chain a year without borrowing.\n\n' +
    'The worry is price: at 212p a share you pay a lot for a snack maker that keeps only about £6 of every £100 it sells.',
  fitScore: 6.1,
  twinEngines: { earningsGrowthPct: 15, multipleNow: 28, multipleFair: 22, explain: 'If spare cash grows 15% a year for 15 years it becomes ~8× bigger. If the market pays 22× instead of 28×, that takes away ~20%. Together ≈ 6×.' },
  priceHistory: [],
  checklist: [
    { key: 'smallCap', label: 'Small company (under $1B)', status: 'pass', note: 'About £148M (about $190M) at 212p a share.' },
    { key: 'highRoic', label: 'Earns a lot on its money', status: 'unclear', note: 'About 16% a year, but only for the last two years.' },
    { key: 'runway', label: 'Long runway to grow', status: 'pass', note: 'In four of Britain’s ten big grocery chains so far.' },
    { key: 'ownerOperator', label: 'Founders run it and own a lot', status: 'pass', note: 'Founders own 31%.' },
    { key: 'valuation', label: 'Reasonable price', status: 'fail', note: 'About 41× spare cash.' },
    { key: 'moat', label: 'Hard to copy', status: 'unclear', note: 'A liked brand, but the bars are easy to copy.' },
    { key: 'coffeeCan', label: 'Could you hold it 10+ years?', status: 'unclear', note: 'Food fashions change.' },
  ],
  sections: (Object.keys(SECTION_TITLES) as SectionId[]).map((id) => ({
    id, title: SECTION_TITLES[id], verdict: koraVerdicts[id][0], grade: koraVerdicts[id][1],
    metrics: koraMetrics.filter((x) => METRIC_META[x.key].section === id),
  })),
  bull: ['Gyms ask for the brand by name', 'Founders own 31% and have never sold a share', 'No debt and £8.5M of cash to open new chains'],
  bear: ['Thin margins: about £6 of every £100 of sales is left', 'Big snack makers could copy the bars', 'The price already expects years of fast growth'],
  mustGoRight: ['Two new grocery chains a year', 'Margins rise as it grows', 'The founders stay'],
  killSwitches: ['A big grocery chain drops it', 'Sales grow less than 10% for a year', 'It borrows to keep growing'],
  sources: [{ title: 'Demo data — Kora Biofoods is a fictional company', url: 'https://example.com' }],
  chapters: [
    { day: 1, date: new Date(Date.now() - 74 * 864e5).toISOString().slice(0, 10), title: 'Why Claude picked it', body: 'Small, founder-run and growing fast without debt.', findings: [], scoreChange: 0 },
  ],
  status: 'watchlist',
  decidedAt: new Date(Date.now() - 72 * 864e5).toISOString(),
  decisionNote: 'Good business, but the price feels high. Wait for next results.',
};

/** Demo only, for tools/smoke.mjs (`hb.demo.pick`): Kora with a fresh deep dive written in pounds. */
export const demoKoraDive = (): Report => {
  const now = new Date();
  return {
    ...structuredClone(demoKora), status: 'researching', decidedAt: undefined, decisionNote: undefined,
    chapters: [...demoKora.chapters, {
      day: 2, date: now.toISOString().slice(0, 10), addedAt: now.toISOString(), title: 'Do gyms and shops keep buying?', angle: 'customers',
      answer: 'Mostly. Gyms reorder every month and bought £4M more than a year ago, but two grocery chains asked for lower prices.',
      body: 'Kora sells to 2,100 gyms, and nine in ten of last year’s gyms still order. The biggest one buys only £1.2M a year.',
      findings: ['Nine in ten gyms still order after a year', 'Two of four grocery chains asked for a lower price'], scoreChange: 0.1,
    }],
  };
};

/** Demo only, for tools/smoke.mjs (`hb.demo.calls` = "old"): a pass and a sale, both with full research and over a month old. */
export const demoOldCalls = (): { passed: Partial<Report>; sold: Partial<Report> } => ({
  passed: { status: 'passed', decidedAt: ago(40), decisionNote: 'The numbers aren’t strong enough. Too risky for me.' },
  sold: {
    status: 'watchlist', decidedAt: ago(35), decisionNote: 'Sold — something about the company changed. A chain dropped its bars.',
    sold: { at: ago(35), addedAt: ago(70), reason: 'story-broke', storyCheck: { at: ago(36), keep: ['unsure', 'good', 'good'], rethink: ['bad', 'good', 'good'] } },
  },
});

/** Demo only, for tools/smoke.mjs (`hb.demo.pile`): two more waiting picks, one of them without its full research.
 * `yours: false` = the same two, but picked for people with other filters. */
export const demoPile = (yours = true): { summaries: ReportSummary[]; report: Report } => {
  const at = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
  const report: Report = {
    ...demoQuil, id: 'd8', createdAt: at(9), ticker: 'LUMA', name: 'Lumen Water Testing', exchange: 'NASDAQ', sector: 'Water testing', fitScore: 6.6,
    whatTheyDo: 'Sells sensors that test drinking water for towns, and charges a yearly fee to watch the results.',
    oneLiner: 'Water sensors for small towns — steady yearly fees, but one supplier makes the key part.',
    bull: ['Towns must test their water by law, so the yearly fee is hard to cut'], bear: ['One supplier makes the key sensor, so a delay there stops new sales'],
  };
  const sum = (r: Pick<Report, 'id' | 'createdAt' | 'ticker' | 'name' | 'oneLiner' | 'fitScore'>): ReportSummary =>
    ({ id: r.id, createdAt: r.createdAt, ticker: r.ticker, name: r.name, oneLiner: r.oneLiner, fitScore: r.fitScore, status: 'new', days: 1, ...(yours ? {} : { yours }) });
  return { report, summaries: [sum(report), sum({ id: 'd9', createdAt: at(12), ticker: 'FERN', name: 'Fernway Garden Tools', oneLiner: 'Battery garden tools sold online — growing, but easy to copy.', fitScore: 4.2 })] };
};

const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
/** "Find by what matters": checklist (smallCap, highRoic, runway, ownerOperator, valuation, moat, coffeeCan) as p/u/f, then grades (growth, profitability, safety, price, owners) as g/o/b, then its sector and [size, return on capital, insider %]. */
const facts = (exchange: string, checks: string, grades: string, sector: string, [marketCapUsd, roicPct, insiderPct]: [number, number | null, number]): TraitFacts => {
  const C = { p: 'pass', u: 'unclear', f: 'fail' } as const;
  const G = { g: 'good', o: 'ok', b: 'bad' } as const;
  const keys = ['smallCap', 'highRoic', 'runway', 'ownerOperator', 'valuation', 'moat', 'coffeeCan'];
  const ids: SectionId[] = ['growth', 'profitability', 'safety', 'price', 'owners'];
  return {
    exchange, sector, marketCapUsd, roicPct, insiderPct,
    checks: Object.fromEntries(keys.map((k, i) => [k, C[checks[i] as keyof typeof C]])),
    grades: Object.fromEntries(ids.map((k, i) => [k, G[grades[i] as keyof typeof G]])),
  };
};
const engines = (earningsGrowthPct: number, multipleNow: number, multipleFair: number): Report['twinEngines'] => ({ earningsGrowthPct, multipleNow, multipleFair, explain: '' });
export const demoHistory: ReportSummary[] = [
  { id: demoReport.id, createdAt: ago(0), ticker: 'NWND', name: 'Northwind Labs', oneLiner: demoReport.oneLiner, fitScore: 7.4, status: 'new', days: 1, facts: traitFacts(demoReport), twinEngines: demoReport.twinEngines },
  { id: 'd2', createdAt: ago(1), ticker: 'ALPN', name: 'Alpine Grid', oneLiner: 'Builds small solar farms and sells the power — growing fast, but borrows heavily and barely profits.', fitScore: 3.8, status: 'passed', days: 1, decidedAt: ago(1), decisionNote: 'Too much debt for a company that barely makes money.', facts: facts('NYSE', 'pfpufuu', 'gbbob', 'Solar power', [480e6, 4, 6]), twinEngines: engines(12, 30, 20) },
  { id: 'd3', createdAt: ago(74), decidedAt: ago(72), ticker: 'KORA', name: 'Kora Biofoods', oneLiner: 'Makes high-protein snacks for gyms and grocery chains — popular brand, thin margins, founder-run.', fitScore: 6.1, status: 'watchlist', days: 3, decisionNote: 'Good business, but the price feels high. Wait for next results.', facts: facts('LSE AIM', 'puppfuu', 'gogbg', 'Packaged foods', [190e6, 16, 31]), twinEngines: engines(15, 28, 22) },
  { id: 'd4', createdAt: ago(182), ticker: 'TIDE', name: 'Tidewater Analytics', oneLiner: demoTide.oneLiner, fitScore: 8.2, status: 'added', days: 3, facts: traitFacts(demoTide), twinEngines: demoTide.twinEngines },
  { id: 'd6', createdAt: ago(200), decidedAt: ago(26), ticker: 'HALO', name: 'Halo Kitchens', oneLiner: 'Rents fitted-out kitchens to delivery-only restaurants — grew fast, but leaned on one big customer.', fitScore: 5.2, status: 'watchlist', days: 2, facts: facts('NASDAQ', 'ppuupfu', 'gooog', 'Restaurant services', [350e6, 18, 12]), twinEngines: engines(14, 18, 18),
    decisionNote: 'Sold — something about the company changed. Their biggest customer, a meal-kit chain, left.',
    sold: { at: ago(26), addedAt: ago(178), reason: 'story-broke' } },
  { id: 'd7', createdAt: ago(17), decidedAt: ago(16), ticker: 'BRIK', name: 'Brickline Homes', oneLiner: 'Builds starter homes in fast-growing towns — sales are rising, but it borrows heavily to buy land.', fitScore: 4.4, status: 'passed', days: 1, facts: facts('NYSE American', 'pfuupff', 'gobgo', 'Homebuilding', [420e6, 11, 14]), twinEngines: engines(8, 9, 11),
    decisionNote: 'It borrows too much to buy land — one bad year and the debt bites.' },
  { id: 'd5', createdAt: ago(4), ticker: 'QUIL', name: 'Quill Payments', oneLiner: 'Card readers and invoicing for hair salons — sticky customers, but big rivals are cutting prices.', fitScore: 5.6, status: 'new', days: 1, facts: facts('OTCQX', 'pppppuu', 'ggoog', demoQuil.sector, [210e6, 21, 16]), twinEngines: demoQuil.twinEngines },
];

export const demoPortfolio: PortfolioItem[] = [
  ['TIDE', 'Tidewater Analytics', 8.2, demoTide.sector], ['MRLN', 'Marlin Health', 7.1, 'Scheduling software for clinics'],
  ['BRSK', 'Brisk Logistics', 6.8, 'Logistics software for warehouses'], ['OKRA', 'Okra Foods', 5.9, 'Plant-based packaged foods'],
  ['VELA', 'Vela Robotics', 7.6, 'Warehouse robots'], ['PNTR', 'Pointer Security', 4.7, 'Security software for small businesses'],
].map(([ticker, name, fit, sector], i) => ({ sector: sector as string,
  slot: i + 1, ticker: ticker as string, name: name as string, reportId: i === 0 ? 'd4' : `p${i}`,
  // (the newest holding is a day past the 30-day look-back mark, so it doesn’t turn "newly due" on every reload)
  addedAt: ago(i === 5 ? 31 : 30 * (6 - i)), note: i === 0 ? 'Every new port makes its data better, so rivals can’t catch up. Strong cash flow. I’d hold through a 50% drop.' : '', ...(i === 0 ? { before: { explain: 'yes' as const, risks: 'yes' as const, hold: 'yes' as const } } : {}), fitScore: fit as number, oneLiner: i === 0 ? demoTide.oneLiner : 'Fictional demo company.',
  // (PNTR's research has no growth number, as some small companies' won't)
  twinEngines: [demoTide.twinEngines, engines(15, 28, 24), engines(12, 22, 20), engines(8, 17, 16), engines(18, 45, 30), null][i],
  // TIDE (bought 6 months ago) has never had a story check, so it's due; the rest were checked recently.
  ...(i === 0 ? {} : { storyCheck: { at: ago(8 * i + 5), keep: [], rethink: [] } }),
  // TIDE: you went through "Thinking of selling?" in a drop three weeks ago and kept it.
  ...(i === 0 ? { kept: [{ at: ago(23), reason: 'price-drop' }] } : {}),
}));


/**
 * Demo only: tomorrow's deep dive on Northwind for each question you can ask, so "skip to tomorrow" can show
 * your question being answered. Fictional, like the rest of the demo.
 */
export const nwndDives: Record<DigAngle, Omit<Chapter, 'day' | 'date' | 'addedAt'>> = {
  management: {
    title: 'Management & insiders: do the founders still have skin in the game?', angle: 'management',
    answer: 'Yes. The two founders still run it, own 22% between them and haven’t sold a share in four years; their bonus is tied to cash flow per share, not size.',
    body: 'Both founders are still in charge: one as chief executive, one running the product. Together they own 22% of the company, and filings show no sales by either since the 2022 listing.\n\nTheir pay leans on long-term shares tied to free cash flow per share — the right target for owners, because it punishes growth bought with new shares.',
    findings: ['Founders own 22%; no insider sales since 2022', 'Bonus tied to free cash flow per share over 3 years', 'One weak spot: the finance chief joined only last year'],
    scoreChange: 0.3,
  },
  moat: {
    title: 'Moat & competitors: could a big vendor squeeze it out?', angle: 'moat',
    answer: 'Probably not soon. Big vendors sell to large fleets and charge 3× more; high switching costs keep small fleets on Northwind, but a cheap “lite” product is the risk to watch.',
    body: 'The two largest route-planning vendors focus on fleets of 500+ trucks and price per seat at roughly three times Northwind’s rate. Neither has a product built for a 20-truck company.\n\nOnce a fleet runs dispatch, invoicing and driver apps on Northwind, switching means retraining every driver — which is why only about 6 in 100 customers leave each year.',
    findings: ['About 6% of customers leave each year — low for small-business software', 'Big vendors price at ~3× per truck', 'Risk: one vendor tested a “lite” plan in Texas this year'],
    scoreChange: 0.4,
  },
  bear: {
    title: 'The bear case, argued hard', angle: 'bear',
    answer: 'The worst case is a trucking recession plus a cheap rival: growth halves for two years and the stock, priced for 30% growth, could fall by half.',
    body: 'Northwind’s customers are small trucking firms — the first to cut costs or close in a freight recession. In 2023 new sign-ups fell by a third for two quarters.\n\nAt 27× free cash flow the price assumes growth stays near 30%. If growth halved for two years, the stock could fall 40–50% even if the business survives fine.',
    findings: ['New sign-ups fell ~33% in the 2023 freight slump', 'A 50% drop is plausible if growth halves — the business would still be profitable', 'Cash of $120M and no debt: it can ride out a bad patch'],
    scoreChange: -0.3,
  },
  customers: {
    title: 'Customers & unit economics: do they stay and spend more?', angle: 'customers',
    answer: 'Yes. Customers who stay spend 24% more each year, and each new one pays back what it cost to win in about 14 months.',
    body: 'For every $100 customers paid a year ago, the same customers pay $124 today — they add trucks and buy extra modules like fuel cards.\n\nWinning a customer costs about 14 months of their payments, and the average customer stays more than eight years, so each one earns many times what it cost.',
    findings: ['Existing customers spend 24% more each year', 'Pays back the cost of winning a customer in ~14 months', 'Average customer stays 8+ years'],
    scoreChange: 0.4,
  },
  valuation: {
    title: 'Valuation for 10× and 100×: what does the price assume?', angle: 'valuation',
    answer: 'It depends on the fuel cards. Today’s price is fair for 10× if growth stays near 25%; 100× needs the fuel-card business to become as big as the software.',
    body: 'At $640M the company is valued at about 27 years of today’s free cash flow. Growing 25% a year for ten years would make cash flow ~9× bigger — a 10× stock if the market keeps paying a similar price.\n\n100× would need a $64B company. That only works if fuel cards, still 5% of sales, grow into a second business as large as the first.',
    findings: ['27× free cash flow — fair, not cheap', '10× needs ~25% growth for a decade', '100× needs fuel cards to match the software business'],
    scoreChange: 0,
  },
  news: {
    title: 'Latest filings & news: what changed last quarter?', angle: 'news',
    answer: 'Little changed: sales grew 29% and cash flow 33% last quarter, the founders didn’t sell, and fuel cards grew fastest — the story is on track.',
    body: 'The third-quarter results showed sales up 29% and free cash flow up 33% from a year earlier. Fuel cards grew 70%, now about 5% of sales.\n\nNo insider sales were filed, and the company repeated its plan to spend on sales staff rather than buy rivals.',
    findings: ['Sales +29%, free cash flow +33% year on year', 'Fuel cards +70%, ~5% of sales', 'No insider sales filed this quarter'],
    scoreChange: 0.2,
  },
};

/**
 * Demo only: tomorrow's on-track check for each of Northwind's "must go right" items (`goal:<n>` questions) —
 * the research reads the latest results against that one item. Fictional, like the rest of the demo.
 */
export const nwndGoalDives: Omit<Chapter, 'day' | 'date' | 'addedAt'>[] = [
  {
    title: 'Growth check: still above 25% a year', angle: 'news', goal: 0,
    answer: 'On track so far: sales grew 29% last quarter and 31% over the past year. Too early to say for 10 years — the next test is a freight slowdown.',
    body: 'Over the last four quarters sales grew 31% and the latest quarter 29% — comfortably above the 25% the 100× case needs.\n\nThe pace has eased from 38% two years ago, mostly because the company is bigger. The real test is the next freight recession, when small fleets stop signing up (in 2023 sign-ups fell by a third).',
    findings: ['Sales +31% over the past year, +29% last quarter', 'Down from 38% two years ago — normal as it grows', 'Watch: sign-ups in the next freight slowdown'],
    scoreChange: 0.2,
  },
  {
    title: 'Fuel cards: 5% of sales today, growing 70% a year', angle: 'news', goal: 1,
    answer: 'Behind, but catching up: fuel cards are 5% of sales, growing 70% a year. At that pace they reach about 20% around 2029 — if growth holds above 50%.',
    body: 'Fuel cards were 2% of sales two years ago and 5% now, growing about 70% a year while the software grows near 30%.\n\nIf fuel cards keep growing above 50% a year they pass 20% of sales around 2029. If growth fades to 35%, it slips to 2032 — the 100× case gets later, not broken.',
    findings: ['Fuel cards ~5% of sales, +70% a year', '20% by ~2029 needs 50%+ growth to continue', 'One in four customers now uses fuel cards, up from one in ten'],
    scoreChange: 0.1,
  },
  {
    title: 'The founders: new four-year terms, no shares sold', angle: 'news', goal: 2,
    answer: 'Yes: both founders are still in their roles, signed new four-year terms in March and haven’t sold a share.',
    body: 'The chief executive and the product chief — the two founders — signed new four-year terms this spring. Filings show no share sales by either.\n\nThe board added an outside chair last year, which is healthy, and nothing in the filings hints at a sale of the company.',
    findings: ['New four-year terms signed in March', 'No insider sales filed', 'Outside chair added in 2025'],
    scoreChange: 0,
  },
];

const localDate = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * "Your tips" in the demo: one answer you haven't read (a made-up hyped company that isn't a fit), one that pointed
 * to research you already have (TIDE), one still waiting, and an older one that offers an update. Fresh dates each time the demo opens.
 */
export function demoTips(): TipRequest[] {
  const answeredZ = ago(0.1);
  return [
    {
      key: 'zephyr-hydrogen', query: 'Zephyr Hydrogen', source: 'social', hooks: ['price-up', 'urgent'], askedAt: ago(2), answeredAt: answeredZ,
      answer: {
        verdict: 'not-a-fit', ticker: 'ZPHR', name: 'Zephyr Hydrogen', date: localDate(answeredZ),
        answer: 'Zephyr has no sales yet and pays its bills by selling new shares, so each share keeps getting a smaller slice — that isn’t how 100-baggers usually start.',
        reasons: [
          'It has no product sales yet — the whole price rests on a plan for 2029.',
          'It sold new shares four times in two years, so every existing share owns less of the company.',
          'The price tripled in a month after paid posts online, with no news from the company itself.',
        ],
        sources: [
          { title: 'Demo: Zephyr Hydrogen yearly report (made-up company)', url: 'https://example.com/demo/zephyr-annual-report' },
          { title: 'Demo: share sales filed in the last two years', url: 'https://example.com/demo/zephyr-share-sales' },
        ],
      },
    },
    { key: 'lumen-bio', query: 'Lumen Bio', source: 'friend', hooks: ['story'], askedAt: ago(0.05) },
    {
      key: 'tidewater', query: 'Tidewater', source: 'friend', hooks: ['growing'], askedAt: ago(4), answeredAt: ago(3), seenAt: ago(3),
      answer: {
        verdict: 'researched', ticker: 'TIDE', name: 'Tidewater Analytics', reportId: 'd4', date: localDate(ago(3)),
        answer: 'It could fit, so Claude wrote full research on it: fast-growing, profitable software for ports, though it leans on a few big customers.',
      },
    },
    {
      key: 'kestrel-mining', query: 'Kestrel Mining', source: 'news', hooks: ['cheap'], askedAt: ago(43), answeredAt: ago(42), seenAt: ago(41),
      answer: {
        verdict: 'not-a-fit', ticker: 'KSTL', name: 'Kestrel Mining', date: localDate(ago(42)),
        answer: 'Kestrel sells one metal at whatever the world price is, so its profits rise and fall with that price instead of growing year after year.',
        reasons: [
          'Its profits swing with the price of copper, which it can’t control.',
          'It needs to borrow heavily to open each new mine.',
        ],
        sources: [
          { title: 'Demo: Kestrel Mining yearly report (made-up company)', url: 'https://example.com/demo/kestrel-annual-report' },
          { title: 'Demo: Kestrel Mining loan filings', url: 'https://example.com/demo/kestrel-loans' },
        ],
      },
    },
  ];
}

/** Demo only, for tools/smoke.mjs (`hb.demo.tips` = "late"): a tip nobody answered, and an update that never came. Fictional. */
export function demoLateTips(): TipRequest[] {
  const tips = demoTips().map((t): TipRequest => (t.key === 'kestrel-mining'
    ? { key: t.key, query: t.query, source: t.source, hooks: t.hooks, askedAt: ago(3), previous: t.answer }
    : t));
  return [{ key: 'brightwater-foods', query: 'Brightwater Foods', source: 'social', hooks: ['price-up', 'story'], askedAt: ago(5) }, ...tips];
}

/** Demo only, for tools/smoke.mjs (`hb.demo.pile` = "many"): a month of research, as long as a real History gets. Fictional. */
export const demoMany = (): ReportSummary[] => ([
  ['PLUM', 'Plumb Billing', 'Telecom billing software', 5.6], ['ORCH', 'Orchard Hill Grocers', 'Natural and organic grocery stores', 4.3],
  ['VETA', 'Veta Surgical', 'Medical device manufacturing', 4.9], ['CASK', 'Cask & Vine', 'Online drinks retail', 5.1],
  ['LEXA', 'Lexa Partners', 'Legal services', 5.5], ['GLOW', 'Glowline Lighting', 'Commercial and emergency lighting', 4.7],
  ['MORT', 'Moorgate Home Loans', 'Mortgage and insurance advice network', 5.1], ['CHAT', 'Chatterbox', 'Customer chat software', 5.2],
  ['BUSY', 'Busyline Systems', 'Public transport technology', 5.3], ['LABS', 'Labrook Instruments', 'Scientific instruments', 5],
  ['SAVE', 'Savewell Asset Management', 'Investment management', 5.6], ['TUBS', 'Tubs & Taps', 'Online home-improvement retail', 5.1],
  ['BLSH', 'Blush London', 'Budget cosmetics', 5.4], ['SLAB', 'Slabworks', 'Precast concrete products', 4.9],
  ['CADX', 'Cadex Engineering Software', 'Engineering software', 5.3], ['MIDL', 'Middleway Software', 'Software distribution', 5],
  ['SPEC', 'Specsavvy Eyewear', 'Online eyewear retail', 4.6], ['NURS', 'Bedside Colleges', 'Healthcare career schools', 5.3],
  ['TRCE', 'Tracewell', 'Food-safety record keeping', 4.4], ['PUMP', 'Magna Pumps', 'Medical devices', 4.8],
] as [string, string, string, number][]).map(([ticker, name, sector, fitScore], i) => ({
  id: `m${i}`, createdAt: ago(i + 1.5), ticker, name, fitScore, status: 'new', days: 1, yours: i < 3 ? undefined : false,
  oneLiner: 'Fictional demo company, here to make the list long.', facts: { exchange: i % 3 ? 'NASDAQ' : 'LSE AIM', sector },
}));
