import { METRIC_META, SECTION_TITLES, type Metric, type MetricKey, type Report, type SectionId } from '@hb/shared';
import type { PortfolioItem, ReportSummary } from './types.ts';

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
    'Northwind sells route-planning software to small and mid-size trucking companies — the 90% of the industry that the big vendors ignore.\n\n' +
    'Once a fleet runs its daily operations on Northwind, switching is painful, so customers stay and buy more modules. Last year, existing customers spent 24% more than the year before.\n\n' +
    'It serves about 4% of its target market today. If it keeps growing 25–30% a year for a decade and the market values it like peers, the stock could rise 20–40×. Reaching 100× needs a second product line, which it has started (fuel cards).\n\n' +
    'Why might the market miss it? It is tiny, covered by only one analyst, and its customers are unglamorous.',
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

const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
export const demoHistory: ReportSummary[] = [
  { id: demoReport.id, createdAt: ago(0), ticker: 'NWND', name: 'Northwind Labs', oneLiner: demoReport.oneLiner, fitScore: 7.4, status: 'new', days: 1 },
  { id: 'd2', createdAt: ago(1), ticker: 'ALPN', name: 'Alpine Grid', oneLiner: 'Fictional demo company.', fitScore: 3.8, status: 'passed', days: 1 },
  { id: 'd3', createdAt: ago(2), ticker: 'KORA', name: 'Kora Biofoods', oneLiner: 'Fictional demo company.', fitScore: 6.1, status: 'watchlist', days: 3 },
  { id: 'd4', createdAt: ago(3), ticker: 'TIDE', name: 'Tidewater Analytics', oneLiner: 'Fictional demo company.', fitScore: 8.2, status: 'added', days: 2 },
  { id: 'd5', createdAt: ago(4), ticker: 'QUIL', name: 'Quill Payments', oneLiner: 'Fictional demo company.', fitScore: 4.4, status: 'passed', days: 1 },
];

export const demoPortfolio: PortfolioItem[] = [
  ['TIDE', 'Tidewater Analytics', 8.2], ['MRLN', 'Marlin Health', 7.1], ['BRSK', 'Brisk Logistics', 6.8],
  ['OKRA', 'Okra Foods', 5.9], ['VELA', 'Vela Robotics', 7.6], ['PNTR', 'Pointer Security', 4.7],
].map(([ticker, name, fit], i) => ({
  slot: i + 1, ticker: ticker as string, name: name as string, reportId: `p${i}`,
  addedAt: ago(30 * (6 - i)), note: '', fitScore: fit as number, oneLiner: 'Fictional demo company.',
}));

