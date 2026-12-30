import { describe, expect, it } from 'vitest';
import type { ReportSummary } from '../api/types.ts';
import { benchIntro, benchItems, durationWords, openSlotsRow } from './watchBench.ts';

const NOW = Date.parse('2026-12-04T10:00:00.000Z');
const ago = (d: number) => new Date(NOW - d * 864e5).toISOString();
const r = (id: string, fitScore: number, status: ReportSummary['status'], extra: Partial<ReportSummary> = {}): ReportSummary => ({
  id, createdAt: ago(100), ticker: id.toUpperCase(), name: `${id} Inc`, oneLiner: '', fitScore, status, days: 1, ...extra,
});

describe('watch bench', () => {
  it('keeps only watchlisted stocks, best fit first', () => {
    const list = [r('a', 5.1, 'watchlist', { decidedAt: ago(3) }), r('b', 8, 'added'), r('c', 7.2, 'watchlist', { decidedAt: ago(70) }), r('d', 6, 'passed')];
    expect(benchItems(list, NOW).map((x) => x.report.id)).toEqual(['c', 'a']);
  });

  it('counts time from the watchlist call, falling back to the research date', () => {
    const [withCall] = benchItems([r('a', 5, 'watchlist', { decidedAt: ago(10) })], NOW);
    expect(withCall!.days).toBe(10);
    expect(withCall!.since).toBe('Watching for 10 days');
    expect(withCall!.secondLook).toBe(false);
    const [old] = benchItems([r('b', 5, 'watchlist')], NOW);
    expect(old!.days).toBe(100);
    expect(old!.since).toBe('Watching for 3 months');
    expect(old!.secondLook).toBe(true);
    const [fresh] = benchItems([r('c', 5, 'watchlist', { decidedAt: ago(0.2) })], NOW);
    expect(fresh!.since).toBe('Watching since today');
  });

  it('says when a watched stock is one you sold', () => {
    const [sold] = benchItems([r('a', 5, 'watchlist', { decidedAt: ago(26), sold: { at: ago(26), addedAt: ago(178), reason: 'story-broke' } })], NOW);
    expect(sold!.since).toBe('Sold after 4 months · 4 weeks ago');
  });

  it('nudges a second look from 60 days', () => {
    expect(benchItems([r('a', 5, 'watchlist', { decidedAt: ago(59) })], NOW)[0]!.secondLook).toBe(false);
    expect(benchItems([r('a', 5, 'watchlist', { decidedAt: ago(60) })], NOW)[0]!.secondLook).toBe(true);
  });

  it('says durations in plain words', () => {
    expect(durationWords(0)).toBe('today');
    expect(durationWords(1)).toBe('1 day');
    expect(durationWords(13)).toBe('13 days');
    expect(durationWords(21)).toBe('3 weeks');
    expect(durationWords(61)).toBe('2 months');
  });

  it('frames the list around open slots', () => {
    expect(benchIntro(4, 1)).toMatch(/liked this one/);
    expect(benchIntro(1, 2)).toMatch(/liked these/);
    expect(benchIntro(0, 2)).toMatch(/full.*story check/);
    expect(benchIntro(3, 0)).toMatch(/tap Watchlist/);
  });

  it('rests for two months after you looked again, but only for this same watch', () => {
    const kora = r('a', 5, 'watchlist', { decidedAt: ago(100) });
    const look = (at: number, callAt = ago(100)) => ({ reviews: { a: { id: 'a', ticker: 'A', kind: 'watchlist' as const, callAt, at: ago(at), verdict: 'same' as const } } });
    const [rested] = benchItems([kora], NOW, look(20));
    expect(rested).toMatchObject({ secondLook: false, looked: 'looked again 3 weeks ago', since: 'Watching for 3 months' });
    expect(benchItems([kora], NOW, look(61))[0]!.secondLook).toBe(true);
    expect(benchItems([kora], NOW, look(20, ago(300)))[0]).toMatchObject({ secondLook: true, looked: null });
  });

  it('says every open slot in one row, pointing at the watchlist when it has something', () => {
    expect(openSlotsRow(4, 2, 6)).toEqual({ title: '4 open slots', sub: 'No rush. 2 wait on your watchlist', toList: true });
    expect(openSlotsRow(1, 0, 9)).toEqual({ title: '1 open slot', sub: 'No rush. See today’s research', toList: false });
    expect(openSlotsRow(3, 1, 7)!.sub).toBe('No rush. 1 waits on your watchlist');
    expect(openSlotsRow(10, 0, 0)!.sub).toMatch(/one at a time/);
    expect(openSlotsRow(0, 2, 10)).toBeNull();
  });
});
