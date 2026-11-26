/**
 * Shared domain types used by both the server (which produces reports)
 * and the web app (which renders them). Keep this file dependency-free.
 */

export type CheckStatus = 'pass' | 'fail' | 'unclear';
export type Grade = 'good' | 'ok' | 'bad';
export type Unit = 'usd' | 'pct' | 'x' | 'count' | 'years';

export type MetricKey =
  | 'revenueGrowth'
  | 'freeCashFlow'
  | 'roic'
  | 'grossMargin'
  | 'netCash'
  | 'shareCount'
  | 'insiderOwnership'
  | 'marketCap'
  | 'priceToFcf'
  | 'peRatio';

export interface SeriesPoint {
  /** Usually a fiscal year, e.g. "2021". */
  label: string;
  value: number;
}

export interface Metric {
  key: MetricKey;
  label: string;
  /** Raw value in `unit`; null when not available. */
  value: number | null;
  unit: Unit;
  grade: Grade;
  /** Plain-language explanation written for THIS company. */
  explain: string;
  /** Optional history used for charts. */
  series?: SeriesPoint[];
  /** Where the number came from: a data provider or Claude's web research. */
  source: 'data-provider' | 'web-research';
}

export type SectionId = 'growth' | 'profitability' | 'safety' | 'price' | 'owners';

export interface Section {
  id: SectionId;
  title: string;
  /** One-line plain-language verdict for this section. */
  verdict: string;
  grade: Grade;
  metrics: Metric[];
}

export interface ChecklistItem {
  key: string;
  label: string;
  status: CheckStatus;
  note: string;
}

export interface Chapter {
  /** 1 = the original pick; 2+ = "keep researching" days. */
  day: number;
  date: string; // ISO date
  title: string;
  /** Markdown-light plain text (paragraphs separated by blank lines). */
  body: string;
  findings: string[];
  /** How this chapter moved the fit score (e.g. +1, -0.5). */
  scoreChange: number;
}

export type ReportStatus = 'new' | 'researching' | 'added' | 'watchlist' | 'passed';

export interface Report {
  id: string;
  createdAt: string; // ISO datetime
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  /** The idea in one sentence a non-investor understands. */
  oneLiner: string;
  /** 3–5 short paragraphs: what the company does and why it could grow 100x. */
  story: string;
  /** 0–10: how well it fits the 100-bagger profile. */
  fitScore: number;
  checklist: ChecklistItem[];
  sections: Section[];
  twinEngines: {
    earningsGrowthPct: number | null;
    multipleNow: number | null;
    multipleFair: number | null;
    explain: string;
  };
  priceHistory: SeriesPoint[];
  bull: string[];
  bear: string[];
  mustGoRight: string[];
  killSwitches: string[];
  sources: { title: string; url: string }[];
  chapters: Chapter[];
  status: ReportStatus;
}

export interface Holding {
  slot: number; // 1..10
  ticker: string;
  name: string;
  reportId: string;
  addedAt: string;
  note: string;
}

export interface Settings {
  maxMarketCapUsd: number;
  minRoicPct: number;
  minInsiderPct: number;
  markets: string[];
  avoidSectors: string[];
  noRepeatMonths: number;
  /** Local time the notification goes out, "HH:MM". */
  notifyAt: string;
  timezone: string;
}

/** What the app shows on the Today screen. */
export interface TodayPayload {
  report: Report | null;
  /** Set when the user chose "keep researching" — Claude stays on this stock. */
  focus: { reportId: string; ticker: string; day: number } | null;
  portfolioCount: number;
}

export const PORTFOLIO_SIZE = 10;

/** Plain-language labels; the professional term goes in the info sheet. */
export const METRIC_META: Record<MetricKey, { label: string; unit: Unit; section: SectionId }> = {
  revenueGrowth: { label: 'Sales growth / yr', unit: 'pct', section: 'growth' },
  freeCashFlow: { label: 'Free cash flow', unit: 'usd', section: 'profitability' },
  roic: { label: 'Return on capital', unit: 'pct', section: 'profitability' },
  grossMargin: { label: 'Gross margin', unit: 'pct', section: 'profitability' },
  netCash: { label: 'Cash minus debt', unit: 'usd', section: 'safety' },
  shareCount: { label: 'Share dilution / yr', unit: 'pct', section: 'safety' },
  insiderOwnership: { label: 'Owned by insiders', unit: 'pct', section: 'owners' },
  marketCap: { label: 'Company size', unit: 'usd', section: 'price' },
  priceToFcf: { label: 'Price / free cash flow', unit: 'x', section: 'price' },
  peRatio: { label: 'Price / earnings', unit: 'x', section: 'price' },
};

export const SECTION_TITLES: Record<SectionId, string> = {
  growth: 'Is it growing?',
  profitability: 'Does it make real money?',
  safety: 'Can it survive bad times?',
  price: 'Is the price fair?',
  owners: 'Do the bosses have skin in the game?',
};

export const DEFAULT_SETTINGS: Settings = {
  maxMarketCapUsd: 1_000_000_000,
  minRoicPct: 15,
  minInsiderPct: 10,
  markets: ['US'],
  avoidSectors: [],
  noRepeatMonths: 6,
  notifyAt: '09:00',
  timezone: 'Asia/Jerusalem',
};
