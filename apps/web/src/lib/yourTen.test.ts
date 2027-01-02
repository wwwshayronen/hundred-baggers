import { describe, expect, it } from 'vitest';
import type { PortfolioItem } from '../api/types.ts';
import { engineSum } from './twinEngines.ts';
import { hangsOn, roughMoney, tenResult, yourTen, type TenStock } from './yourTen.ts';

const item = (slot: number, ticker: string, engines: [number, number, number] | null, fitScore: number | null = 6): PortfolioItem => ({
  slot, ticker, name: ticker, reportId: ticker.toLowerCase(), addedAt: '2026-12-01T00:00:00Z', note: '', fitScore, oneLiner: '', sector: '',
  twinEngines: engines && { earningsGrowthPct: engines[0], multipleNow: engines[1], multipleFair: engines[2], explain: '' },
});
const stocks = (...totals: number[]): TenStock[] => totals.map((total, i) => ({ slot: i + 1, ticker: `S${i + 1}`, reportId: `r${i}`, total }));

describe('your 10, on the research’s estimates', () => {
  it('uses the same number as the report, biggest first', () => {
    const { stocks: s } = yourTen([item(1, 'TXT', [5, 9, 15]), item(2, 'KEYS', [15, 19, 20])]);
    expect(s.map((x) => x.ticker)).toEqual(['KEYS', 'TXT']);
    expect(s[0]!.total).toBe(engineSum({ twinEngines: { earningsGrowthPct: 15, multipleNow: 19, multipleFair: 20, explain: '' } })!.total);
  });

  it('never guesses a missing estimate, and tells a failed load from a missing number', () => {
    const { stocks: s, leftOut } = yourTen([item(1, 'AAA', null), item(2, 'BBB', null, null), { ...item(3, 'CCC', null), twinEngines: undefined }]);
    expect(s).toEqual([]);
    expect(leftOut.map((x) => x.why)).toEqual(['no-estimate', 'unreachable', 'no-estimate']);
  });

  it('adds up equal money in each; a failed one keeps its cost and loses its value', () => {
    const s = stocks(10, 5);
    expect(tenResult(s, 1000, 0)).toEqual({ paidIn: 2000, value: 15000, index: 2000 });
    expect(tenResult(s, 1000, 0, new Set([1]))).toEqual({ paidIn: 2000, value: 5000, index: 2000 });
    expect(tenResult(s, 1000, 0, new Set([1, 2])).value).toBe(0);
  });

  it('says what the result hangs on (index at 8% for 15 years is about 3.2×)', () => {
    expect(hangsOn(stocks(20, 2, 2), 8)).toMatch(/^It hangs on S1\./);
    expect(hangsOn(stocks(9, 8, 5, 4), 8)).toMatch(/^If S1 and S2 went to zero/);
    expect(hangsOn(stocks(3, 2), 8)).toBeNull();
    expect(hangsOn(stocks(9), 8)).toMatch(/all hangs on S1/);
    expect(hangsOn(stocks(30, 20, 10), 8)).toMatch(/any one of them/);
    expect(hangsOn(stocks(8, 8, 8, 8, 6, 6, 6, 6, 6, 6), 8)).toMatch(/your 5 biggest/);
    expect(hangsOn([], 8)).toBeNull();
  });

  it('rounds to what an estimate can carry', () => {
    expect(roughMoney(62_480)).toBe(62_000);
    expect(roughMoney(7_312)).toBe(7_300);
    expect(roughMoney(0)).toBe(0);
  });
});
