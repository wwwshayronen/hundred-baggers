import { describe, expect, it } from 'vitest';
import type { ReportSummary } from '../api/types.ts';
import { benchIntro, benchItems, durationWords, emptySlotLabel, secondLookLine } from './watchBench.ts';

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
    expect(withCall.days).toBe(10);
    expect(withCall.since).toBe('Watching for 10 days');
    expect(withCall.secondLook).toBe(false);
    const [old] = benchItems([r('b', 5, 'watchlist')], NOW);
    expect(old.days).toBe(100);
    expect(old.since).toBe('Watching for 3 months');
    expect(old.secondLook).toBe(true);
    const [fresh] = benchItems([r('c', 5, 'watchlist', { decidedAt: ago(0.2) })], NOW);
    expect(fresh.since).toBe('Watching since today');
  });

  it('says when a watched stock is one you sold', () => {
    const [sold] = benchItems([r('a', 5, 'watchlist', { decidedAt: ago(26), sold: { at: ago(26), addedAt: ago(178), reason: 'story-broke' } })], NOW);
    expect(sold.since).toBe('Sold after 4 months · 4 weeks ago');
  });

  it('nudges a second look from 60 days', () => {
    expect(benchItems([r('a', 5, 'watchlist', { decidedAt: ago(59) })], NOW)[0].secondLook).toBe(false);
    expect(benchItems([r('a', 5, 'watchlist', { decidedAt: ago(60) })], NOW)[0].secondLook).toBe(true);
  });

  it('says durations in plain words', () => {
    expect(durationWords(0)).toBe('today');
    expect(durationWords(1)).toBe('1 day');
    expect(durationWords(13)).toBe('13 days');
    expect(durationWords(21)).toBe('3 weeks');
    expect(durationWords(61)).toBe('2 months');
  });

  it('frames the list around open slots', () => {
    expect(benchIntro(4, 1)).toMatch(/4 open slots.*this one/);
    expect(benchIntro(1, 2)).toMatch(/1 open slot\..*these/);
    expect(benchIntro(0, 2)).toMatch(/full.*story check/);
    expect(benchIntro(3, 0)).toMatch(/tap Watchlist/);
  });

  it('asks about your own reason when there is one', () => {
    const [withNote] = benchItems([r('a', 5, 'watchlist', { decisionNote: 'Wait for results.' })], NOW);
    expect(secondLookLine(withNote)).toMatch(/what you were waiting for/);
    const [noNote] = benchItems([r('a', 5, 'watchlist')], NOW);
    expect(secondLookLine(noNote)).toMatch(/still a company/);
  });

  it('points empty slots at the watchlist when it has something', () => {
    expect(emptySlotLabel(0)).toBe('Empty slot — see today’s pick');
    expect(emptySlotLabel(2)).toBe('Empty slot — 2 on your watchlist');
  });
});
