import { describe, expect, it } from 'vitest';
import { callEffect, callToast, lateSince, lateTerms, pauseTerms, picksAfterCall, tickerList } from './digPause.ts';

describe('how long "keep researching" lasts', () => {
  it('names every way out', () => {
    expect(pauseTerms('NWND', [])).toBe('Claude digs into NWND every day until you add it to your 10, put it on your watchlist or pass.');
    expect(pauseTerms('NWND', undefined)).toBe(pauseTerms('NWND', []));
  });
  it('says every stock needs a call when there are several', () => {
    expect(pauseTerms('NWND', ['TIDE'])).toMatch(/also researching TIDE, so new picks come back once you’ve decided on both\.$/);
    expect(pauseTerms('NWND', ['TIDE', 'QUIL', 'ABCD'])).toMatch(/TIDE, QUIL and 1 more, so .* all of them\.$/);
  });
  it('lists tickers in words', () => {
    expect([tickerList(['A']), tickerList(['A', 'B']), tickerList(['A', 'B', 'C'])]).toEqual(['A', 'A and B', 'A, B and 1 more']);
  });
});

describe('after a call', () => {
  it('promises a new pick only when nothing else is being researched', () => {
    expect(callEffect('pass', [])).toMatch(/new pick with the next research/);
    expect(callToast('pass', [])).toBe('Passed — Claude finds a new one next');
    for (const call of ['watchlist', 'pass'] as const) {
      expect(callEffect(call, ['TIDE'])).toMatch(/stay paused while Claude digs into TIDE/);
      expect(callToast(call, ['TIDE'])).toMatch(/new picks stay paused for TIDE$/);
    }
  });
  it('promises nothing when it can’t tell', () => {
    expect(picksAfterCall(undefined)).toBeNull();
    expect(callEffect('watchlist', undefined)).toBe('It stays in History under Watchlist.');
    expect(callToast('pass', undefined)).toBe('Passed');
  });
});

describe('a deep dive that doesn’t come', () => {
  const ch = (day: number, addedAt?: string) => ({ day, date: '2026-12-20', title: '', body: '', findings: [], scoreChange: 0, addedAt });
  const asked = '2026-12-20T18:00:00Z';
  const at = (iso: string) => new Date(iso);
  it('is late two days after you asked, or after the last dive', () => {
    const r = { status: 'researching' as const, decidedAt: asked, chapters: [ch(1)] };
    expect(lateSince(r, at('2026-12-21T18:00:00Z'))).toBeNull();
    expect(lateSince(r, at('2026-12-22T18:00:00Z'))).toBe(asked);
    const dived = { ...r, chapters: [ch(1), ch(2, '2026-12-21T07:00:00Z')] };
    expect(lateSince(dived, at('2026-12-22T18:00:00Z'))).toBeNull();
    expect(lateSince(dived, at('2026-12-23T08:00:00Z'))).toBe('2026-12-21T07:00:00Z');
  });
  it('claims nothing once you decided, or without a date', () => {
    expect(lateSince({ status: 'watchlist', decidedAt: asked, chapters: [] }, at('2027-01-01T00:00:00Z'))).toBeNull();
    expect(lateSince({ status: 'researching', chapters: [] }, at('2027-01-01T00:00:00Z'))).toBeNull();
  });
  it('names the other stocks that keep picks paused', () => {
    expect(lateTerms(asked, [])).toMatch(/^Nothing new since Dec 20\. New picks stay paused until you decide\./);
    expect(lateTerms(asked, ['TIDE'])).toMatch(/until you decide on this and TIDE\./);
  });
});
