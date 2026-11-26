import type { SeriesPoint } from '@hb/shared';

/** Annual company financials, oldest year first. All money in USD. */
export interface Fundamentals {
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  marketCap: number | null;
  years: string[];
  revenue: number[];
  grossProfit: number[];
  netIncome: number[];
  operatingIncome: number[];
  taxRate: number[];
  freeCashFlow: number[];
  cash: number[];
  totalDebt: number[];
  equity: number[];
  dilutedShares: number[];
  priceHistory: SeriesPoint[];
}

export interface FundamentalsProvider {
  readonly name: string;
  get(ticker: string): Promise<Fundamentals | null>;
}
