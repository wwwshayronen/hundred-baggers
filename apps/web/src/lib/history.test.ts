import { describe, expect, it } from 'vitest';
import type { ReportSummary } from '../api/types.ts';
import { countByFilter, fitBand, listOf, matchesQuery, sortReports, visibleReports } from './history.ts';

const r = (id: string, day: string, fitScore: number, status: ReportSummary['status'], extra: Partial<ReportSummary> = {}): ReportSummary => ({
  id, createdAt: `${day}T06:00:00.000Z`, ticker: id.toUpperCase(), name: `${id} Inc`, oneLiner: '', fitScore, status, days: 1, ...extra,
});
const list = [
  r('aaa', '2026-11-30', 6.1, 'watchlist', { oneLiner: 'Software for trucking fleets' }),
  r('bbb', '2026-12-01', 7.4, 'new', { name: 'Café Bréton' }),
  r('ccc', '2026-11-28', 8.2, 'added'),
  r('ddd', '2026-11-27', 4.4, 'new'),
];

describe('history', () => {
  it('counts each list', () => {
    expect(countByFilter(list)).toEqual({ all: 4, new: 2, added: 1, watchlist: 1, researching: 0, passed: 0, more: 0 });
  });

  it('keeps research that wasn’t picked for you out of Undecided, until you make a call on it', () => {
    const other = r('eee', '2026-11-26', 9, 'new', { yours: false });
    const all = [...list, other];
    expect(countByFilter(all)).toMatchObject({ all: 5, new: 2, more: 1 });
    expect(visibleReports(all, 'new', '', 'fit').map((x) => x.id)).toEqual(['bbb', 'ddd']);
    expect(visibleReports(all, 'more', '', 'fit').map((x) => x.id)).toEqual(['eee']);
    expect(listOf({ ...other, status: 'watchlist' })).toBe('watchlist');
  });

  it('sorts newest first, or by fit with date as tie-break', () => {
    expect(sortReports(list, 'newest').map((x) => x.id)).toEqual(['bbb', 'aaa', 'ccc', 'ddd']);
    expect(sortReports(list, 'fit').map((x) => x.id)).toEqual(['ccc', 'bbb', 'aaa', 'ddd']);
    expect(list[0]!.id).toBe('aaa'); // input untouched
  });

  it('searches ticker, name and what they do, ignoring case and accents', () => {
    expect(matchesQuery(list[0]!, 'TRUCK')).toBe(true);
    expect(matchesQuery(list[0]!, 'software fleets')).toBe(true);
    expect(matchesQuery(list[0]!, 'software ports')).toBe(false);
    expect(matchesQuery(list[1]!, 'cafe breton')).toBe(true);
    expect(matchesQuery(list[1]!, '   ')).toBe(true);
  });

  it('filters, searches and sorts together', () => {
    expect(visibleReports(list, 'new', '', 'fit').map((x) => x.id)).toEqual(['bbb', 'ddd']);
    expect(visibleReports(list, 'all', 'ccc', 'newest').map((x) => x.id)).toEqual(['ccc']);
  });

  it('uses the fit sheet’s bands, in two words', () => {
    expect(fitBand(8.2)).toEqual({ tone: 'good', word: 'Rare fit' });
    expect(fitBand(7)).toEqual({ tone: 'good', word: 'Good fit' });
    expect(fitBand(6.96).word).toBe('Good fit'); // shows as 7.0
    expect(fitBand(6.9)).toEqual({ tone: 'ok', word: 'Partial fit' });
    expect(fitBand(4.9).word).toBe('Weak fit');
  });
});
