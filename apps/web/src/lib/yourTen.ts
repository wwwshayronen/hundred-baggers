import type { PortfolioItem } from '../api/types.ts';
import { DEFAULT_YEARS, engineSum } from './twinEngines.ts';

/**
 * "What could my 10 become?", answered with the stocks you really own: each one's own estimate from its research
 * (the same 15-year number as on its report), what they add up to with the same money in each, and how much of
 * that hangs on one or two of them. An estimate is a hope, so any stock can be set to fail.
 */

export interface TenStock {
  slot: number;
  ticker: string;
  reportId: string;
  /** Times today's price after 15 years, on the research's estimate. */
  total: number;
}

export interface TenLeftOut {
  slot: number;
  ticker: string;
  reportId: string;
  /** Its research couldn't load just now, or it has no growth number. Never guessed. */
  why: 'unreachable' | 'no-estimate';
}

export function yourTen(items: readonly PortfolioItem[]): { stocks: TenStock[]; leftOut: TenLeftOut[] } {
  const stocks: TenStock[] = [];
  const leftOut: TenLeftOut[] = [];
  for (const { slot, ticker, reportId, fitScore, twinEngines } of items) {
    const sum = twinEngines ? engineSum({ twinEngines }) : null;
    if (sum) stocks.push({ slot, ticker, reportId, total: sum.total });
    // Every report has a fit score: without one, the report itself didn't load.
    else leftOut.push({ slot, ticker, reportId, why: fitScore === null ? 'unreachable' : 'no-estimate' });
  }
  stocks.sort((a, b) => b.total - a.total);
  return { stocks, leftOut };
}

/** Two digits is all an estimate can carry: $62,480 → $62,000. */
export function roughMoney(v: number): number {
  if (!(v > 0)) return 0;
  const step = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / step) * step;
}

export interface TenResult {
  paidIn: number;
  value: number;
  index: number;
}

/** The same `stake` in every stock, left alone for 15 years; the ones in `failed` (slots) end at zero. */
export function tenResult(stocks: readonly TenStock[], stake: number, indexPct: number, failed: ReadonlySet<number> = new Set()): TenResult {
  const paidIn = stake * stocks.length;
  return {
    paidIn,
    value: roughMoney(stocks.reduce((s, x) => s + (failed.has(x.slot) ? 0 : stake * x.total), 0)),
    index: roughMoney(paidIn * Math.pow(1 + indexPct / 100, DEFAULT_YEARS)),
  };
}

export const joinNames = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/**
 * What the result hangs on: the fewest stocks (biggest first) that would have to go to zero before a plain index
 * fund wins. Null when the index fund already wins with every estimate coming true.
 */
export function hangsOn(stocks: readonly TenStock[], indexPct: number): string | null {
  const n = stocks.length;
  if (!n) return null;
  const index = n * Math.pow(1 + indexPct / 100, DEFAULT_YEARS);
  const big = [...stocks].sort((a, b) => b.total - a.total);
  let left = big.reduce((s, x) => s + x.total, 0);
  if (left < index) return null;
  if (n === 1) return `It all hangs on ${big[0]!.ticker}. If it fails, there’s nothing else to carry you.`;
  let k = 0;
  while (k < n && left >= index) left = k === n - 1 ? 0 : left - big[k++]!.total;
  if (left === 0) return 'On these estimates, any one of them working out would be enough to beat an index fund.';
  const gone = big.slice(0, k).map((x) => x.ticker);
  if (k === 1) return `It hangs on ${gone[0]}. If that one alone went to zero, an index fund would have done better.`;
  return `If ${k <= 3 ? joinNames(gone) : `your ${k} biggest`} went to zero, an index fund would have done better.`;
}
