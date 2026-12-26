import { describe, expect, it } from 'vitest';
import { callEffect, callToast, pauseTerms, picksAfterCall, tickerList } from './digPause.ts';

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
