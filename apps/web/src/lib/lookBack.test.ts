import { describe, expect, it } from 'vitest';
import type { Report } from '@hb/shared';
import { demoHistory, demoPortfolio, demoTide } from '../api/demoData.ts';
import type { PortfolioItem, ReportSummary } from '../api/types.ts';
import {
  agoText, cleanLookBack, dueCalls, emptyLog, followUp, isDue, lookBackLine, mergeLookBack, nextDue, pastCalls, review, roundSummary,
  sinceCall, withReview, LESSON_MAX, ROUND_SIZE, type PastCall,
} from './lookBack.ts';

const now = new Date('2026-12-13T10:00:00Z');
const ago = (d: number) => new Date(now.getTime() - d * 864e5).toISOString();
const holding = (over: Partial<PortfolioItem>): PortfolioItem => ({
  slot: 1, ticker: 'AAA', name: 'Aaa', reportId: 'a', addedAt: ago(100), note: '', fitScore: 7, oneLiner: '', sector: '', ...over,
});
const summary = (over: Partial<ReportSummary>): ReportSummary => ({
  id: 'x', createdAt: ago(200), ticker: 'XXX', name: 'Xxx', oneLiner: '', fitScore: 5, status: 'watchlist', days: 1, ...over,
});
const call = (over: Partial<PastCall>): PastCall => ({ id: 'a', ticker: 'AAA', name: 'Aaa', kind: 'added', at: ago(100), fitScore: 7, ...over });

describe('past calls', () => {
  it('lists your 10, then watchlist, passes and sells — each with its reason and date', () => {
    const calls = pastCalls([
      summary({ id: 'w', ticker: 'WWW', decidedAt: ago(40), decisionNote: ' wait for results ' }),
      summary({ id: 'p', ticker: 'PPP', status: 'passed', decidedAt: ago(50) }),
      summary({ id: 's', ticker: 'SSS', decidedAt: ago(10), sold: { at: ago(35), addedAt: ago(300), reason: 'story-broke' }, decisionNote: 'Customer left' }),
      summary({ id: 'a', status: 'added', decidedAt: ago(100) }),
      summary({ id: 'n', status: 'new' }),
      summary({ id: 'r', status: 'researching', decidedAt: ago(90) }),
      summary({ id: 'nodate', status: 'passed' }),
    ], [holding({ note: 'Strong moat' })]);
    expect(calls.map((c) => `${c.ticker}:${c.kind}`)).toEqual(['AAA:added', 'WWW:watchlist', 'PPP:passed', 'SSS:sold']);
    expect(calls[0]).toMatchObject({ reason: 'Strong moat', slot: 1 });
    expect(calls[1]!.reason).toBe('wait for results');
    expect(calls[3]!.at).toBe(ago(35)); // a sell dates from the sale
  });

  it('works on the demo: 6 holdings, KORA and HALO (sold), ALPN has no date', () => {
    const calls = pastCalls(demoHistory, demoPortfolio);
    expect(calls.filter((c) => c.kind === 'added')).toHaveLength(6);
    expect(calls.find((c) => c.ticker === 'HALO')?.kind).toBe('sold');
    expect(calls.find((c) => c.ticker === 'ALPN')).toBeUndefined();
  });
});

describe('what is due', () => {
  it('waits a month, then asks once per call', () => {
    expect(isDue(call({ at: ago(29) }), emptyLog(), now)).toBe(false);
    expect(isDue(call({ at: ago(30) }), emptyLog(), now)).toBe(true);
    const c = call({ kind: 'passed' });
    const log = withReview(emptyLog(), review(c, 'same', '', new Date(now.getTime() - 200 * 864e5)));
    expect(isDue(c, log, now)).toBe(false);
  });

  it('a stock you own comes back every 90 days; a new call on the same stock is due again', () => {
    const c = call({});
    const reviewed = (d: number) => withReview(emptyLog(), review(c, 'same', '', new Date(now.getTime() - d * 864e5)));
    expect(isDue(c, reviewed(89), now)).toBe(false);
    expect(isDue(c, reviewed(90), now)).toBe(true);
    const log = withReview(emptyLog(), review(call({ kind: 'watchlist', at: ago(200) }), 'same', '', now));
    expect(isDue(c, log, now)).toBe(true);
  });

  it('a round puts reasons first, mixes kinds, then goes oldest first', () => {
    const calls = [
      call({ id: '1', ticker: 'A1', at: ago(300) }), call({ id: '2', ticker: 'A2', at: ago(200), reason: 'r' }),
      call({ id: '3', ticker: 'A3', at: ago(250), reason: 'r' }), call({ id: '4', ticker: 'W1', kind: 'watchlist', at: ago(60), reason: 'r' }),
      call({ id: '5', ticker: 'P1', kind: 'passed', at: ago(40) }), call({ id: '6', ticker: 'NEW', at: ago(3), reason: 'r' }),
    ];
    const { all, round } = dueCalls(calls, emptyLog(), now);
    expect(all.map((c) => c.ticker)).toEqual(['A3', 'A2', 'W1', 'A1', 'P1']);
    expect(round.map((c) => c.ticker)).toEqual(['A3', 'W1', 'P1']);
    expect(round).toHaveLength(ROUND_SIZE);
  });

  it('demo: a round starts with TIDE and KORA', () => {
    const { round } = dueCalls(pastCalls(demoHistory, demoPortfolio), emptyLog());
    expect(round.slice(0, 2).map((c) => c.ticker)).toEqual(['TIDE', 'KORA']);
  });

  it('says when the next call is ready', () => {
    expect(nextDue([call({ at: ago(20) })], emptyLog(), now)?.inDays).toBe(10);
    const c = call({ kind: 'passed', at: ago(60) });
    expect(nextDue([c], withReview(emptyLog(), review(c, 'same', '', now)), now)).toBeNull();
    const own = call({ at: ago(60) });
    expect(nextDue([own], withReview(emptyLog(), review(own, 'same', '', now)), now)?.inDays).toBe(90);
    expect(nextDue([], emptyLog(), now)).toBeNull();
    expect(lookBackLine(0, null)).toMatch(/a month later/);
    expect(lookBackLine(5, null)).toBe('Would you make the same calls today? · about 3 min');
    expect(lookBackLine(0, { inDays: 1 })).toBe('Your next call is ready in 1 day');
  });
});

describe('what happened since', () => {
  it('lists deep dives added after the call, your story check and times you kept it', () => {
    const tide = demoTide as Report;
    const items = sinceCall({ at: ago(30), kind: 'added' }, tide, {
      storyCheck: { at: ago(5), keep: ['good', 'unsure'], rethink: ['good'] }, kept: [{ at: ago(10), reason: 'price-drop' }, { at: ago(40), reason: 'x' }],
    });
    expect(items.filter((i) => i.kind === 'dive').length).toBe(tide.chapters.filter((c) => c.day > 1).length);
    expect(items.find((i) => i.kind === 'story')?.text).toMatch(/2 of 3 parts still holding/);
    expect(items.find((i) => i.kind === 'kept')?.text).toMatch(/thought about selling on .* and kept it/);
  });

  it('says plainly when nothing happened', () => {
    const [only] = sinceCall({ at: ago(1), kind: 'passed' }, { chapters: [{ day: 2, date: '2020-01-01', title: 'Old', body: '', findings: [], scoreChange: 0 }] });
    expect(only).toMatchObject({ kind: 'none' });
  });
});

describe('answers', () => {
  it('offers the one right next step, never a verdict on the stock', () => {
    expect(followUp(call({ slot: 2 }), 'different').next?.to).toBe('sell');
    expect(followUp(call({ kind: 'passed' }), 'different').next?.to).toBe('report');
    expect(followUp(call({}), 'unsure').next?.to).toBe('story');
    expect(followUp(call({}), 'same').next).toBeUndefined();
    for (const k of ['added', 'watchlist', 'passed', 'sold'] as const) {
      for (const v of ['same', 'different', 'unsure'] as const) expect(followUp(call({ kind: k }), v).body).not.toMatch(/\b(buy|sell) (it|now)\b/i);
    }
  });

  it('keeps a lesson short and drops an empty one', () => {
    expect(review(call({}), 'same', '   ').lesson).toBeUndefined();
    expect(review(call({}), 'same', 'x'.repeat(300)).lesson).toHaveLength(LESSON_MAX);
  });

  it('summarises a round', () => {
    const r = (v: 'same' | 'different' | 'unsure') => review(call({}), v, '');
    expect(roundSummary([r('same'), r('different'), r('unsure')]).body).toMatch(/^1 still holds, 1 you see differently now and 1 you’re not sure about\./);
    expect(roundSummary([r('same')]).title).toBe('You looked back at 1 call');
  });

  it('agoText reads naturally', () => {
    expect(agoText(ago(0), now)).toBe('today');
    expect(agoText(ago(35), now)).toBe('5 weeks ago');
    expect(agoText(ago(180), now)).toBe('6 months ago');
  });
});

describe('saved log', () => {
  it('cleans what it reads and merges by newest review', () => {
    const good = review(call({}), 'same', 'hold on', new Date(now.getTime() - 864e5));
    const newer = review(call({}), 'different', '', now);
    expect(cleanLookBack({ reviews: { a: good, b: { verdict: 'meh' }, c: null } })).toEqual({ reviews: { a: good } });
    expect(cleanLookBack(null)).toEqual(emptyLog());
    expect(mergeLookBack({ reviews: { a: good } }, { reviews: { a: newer } }).reviews.a!.verdict).toBe('different');
    expect(mergeLookBack({ reviews: { a: newer } }, { reviews: { a: good } }).reviews.a!.verdict).toBe('different');
  });
});
