import { describe, expect, it } from 'vitest';
import type { ReportSummary } from '../api/types.ts';
import { CHOSEN_SHOWN, arrange, countByFilter, fitBand, listOf, matchesQuery, shortName, shortWhat, sortReports, visibleReports } from './history.ts';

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

describe('a long list in parts', () => {
  const now = new Date('2026-12-27T10:00:00.000Z');
  const day = (n: number) => new Date(now.getTime() - n * 864e5).toISOString().slice(0, 10);
  const sectors = ['Billing software', 'Grocery stores', 'Legal services', 'Zeppelins'];
  const many = Array.from({ length: 20 }, (_, i) => r(`c${i}`, day(i * 2), 4 + (i % 5), 'new', { facts: { sector: sectors[i % 4] } }));
  const shown = (s: ReturnType<typeof arrange>) => s.flatMap((x) => x.rows.map((y) => y.id));
  const view = { filter: 'all', sort: 'newest', searching: false } as const;

  it('never loses or repeats a company, whichever way you look', () => {
    const mixed = many.map((x, i) => (i % 3 ? x : { ...x, status: 'watchlist' as const }));
    for (const filter of ['all', 'new'] as const) for (const sort of ['newest', 'fit', 'kind'] as const) for (const searching of [true, false]) {
      const rows = visibleReports(mixed, filter, '', sort);
      expect(shown(arrange(rows, { filter, sort, searching }, now)).sort(), `${filter} ${sort}`).toEqual(rows.map((x) => x.id).sort());
    }
  });

  it('starts with the ones you chose, then the rest by when it was researched', () => {
    const mine = many.map((x, i) => (i === 9 ? { ...x, status: 'added' as const } : i === 4 ? { ...x, status: 'watchlist' as const } : i === 5 ? { ...x, status: 'passed' as const } : x));
    const parts = arrange(sortReports(mine, 'newest'), view, now);
    expect(parts.map((p) => p.title)).toEqual(['The ones you chose', 'The last 7 days', 'Earlier in December', 'November']);
    expect(parts[0]).toMatchObject({ style: 'full', cap: undefined });
    expect(parts[0]!.rows.map((x) => x.id)).toEqual(['c9', 'c4']);
    expect(parts.slice(1).every((p) => p.style === 'short')).toBe(true);
    expect(shown(parts.slice(1))).toContain('c5'); // passed: still there, just short
  });

  it('caps a long list of choices, but never hides just one', () => {
    const chose = (n: number) => arrange(many.map((x, i) => (i < n ? { ...x, status: 'watchlist' as const } : x)), view, now)[0]!;
    expect(chose(CHOSEN_SHOWN + 1).cap).toBeUndefined();
    expect(chose(CHOSEN_SHOWN + 2).cap).toBe(CHOSEN_SHOWN);
  });

  it('says the year once it isn’t this one', () => {
    const old = [...many, r('old', '2025-11-02', 5, 'new')];
    expect(arrange(sortReports(old, 'newest'), view, now).at(-1)!.title).toBe('November 2025');
  });

  it('groups best fit by band, best first', () => {
    const parts = arrange(visibleReports(many, 'all', '', 'fit'), { ...view, sort: 'fit' }, now);
    expect(parts.map((p) => [p.title, p.note])).toEqual([['Rare fit', '8 or more'], ['Good fit', '7.0 to 7.9'], ['Partial fit', '5.0 to 6.9'], ['Weak fit', 'under 5']]);
  });

  it('folds what they do on a long list, and opens it when you search', () => {
    const rows = visibleReports(many, 'all', '', 'kind');
    const parts = arrange(rows, { ...view, sort: 'kind' }, now);
    expect(parts.map((p) => p.id)).toEqual(['tech', 'shops', 'services', 'other']);
    expect(parts.every((p) => p.folded)).toBe(true);
    expect(arrange(rows, { ...view, sort: 'kind', searching: true }, now).some((p) => p.folded)).toBe(false);
  });

  it('keeps full rows for a few companies and for your own lists', () => {
    expect(arrange(many.slice(0, 5), view, now)).toMatchObject([{ style: 'full' }]);
    expect(arrange(many, { ...view, filter: 'passed' }, now)).toMatchObject([{ style: 'full' }]);
    expect(arrange([], view, now)).toEqual([]);
  });

  it('says what a company does, and finds it by that or by country', () => {
    const uk = r('uk', day(1), 5, 'new', { oneLiner: 'Quiet and cheap.', facts: { sector: 'Telecom billing software', exchange: 'LSE AIM' } });
    expect(shortWhat(uk)).toBe('Telecom billing software');
    expect(shortWhat({ ...uk, facts: undefined })).toBe('Quiet and cheap.');
    expect(matchesQuery(uk, 'telecom')).toBe(true);
    expect(matchesQuery(uk, 'uk billing')).toBe(true);
  });

  it('drops legal endings from a name, never the name itself', () => {
    expect(['Natural Grocers by Vitamin Cottage, Inc.', 'Keystone Law Group plc', 'Text S.A.', 'Mortgage Advice Bureau (Holdings) plc', 'Ituran Location and Control Ltd.', 'Selective Search', 'Plc'].map(shortName))
      .toEqual(['Natural Grocers by Vitamin Cottage', 'Keystone Law Group', 'Text', 'Mortgage Advice Bureau', 'Ituran Location and Control', 'Selective Search', 'Plc']);
  });
});
