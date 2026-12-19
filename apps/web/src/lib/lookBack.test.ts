import { describe, expect, it } from 'vitest';
import type { Report } from '@hb/shared';
import { demoHistory, demoPortfolio, demoTide } from '../api/demoData.ts';
import type { PortfolioItem, ReportSummary } from '../api/types.ts';
import {
  agoText, cleanLookBack, dueCalls, emptyLog, followUp, isDue, lookBackLine, mergeLookBack, nextDue, pastCalls, review, roundSummary,
  sinceCall, withReview, LESSON_MAX, ROUND_SIZE, type PastCall,
  callPatterns, futureNotes, noteSource, notesFor, reasonThemes,
  CARD_REST_DAYS, holdingsLookRow, lastLookedAt, lookBackCard, lookedBackText, offerLookBack, reviewFor,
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
    expect(calls.find((c) => c.ticker === 'ALPN')?.kind).toBe('passed'); // decided yesterday: not due yet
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

describe('bringing the look-back to people', () => {
  const looked = (c: PastCall, d: number, verdict: 'same' | 'different' | 'unsure' = 'same') => review(c, verdict, '', new Date(now.getTime() - d * 864e5));

  it('Today offers it only with calls ready, and rests two weeks after a look-back or a "Not now"', () => {
    const c = call({});
    expect(offerLookBack({ due: 0, log: emptyLog(), now })).toBe(false);
    expect(offerLookBack({ due: 2, log: emptyLog(), now })).toBe(true);
    expect(offerLookBack({ due: 2, log: emptyLog(), snoozedAt: ago(3), now })).toBe(false);
    expect(offerLookBack({ due: 2, log: emptyLog(), snoozedAt: ago(CARD_REST_DAYS), now })).toBe(true);
    expect(offerLookBack({ due: 2, log: emptyLog(), snoozedAt: 'garbage', now })).toBe(true);
    expect(offerLookBack({ due: 2, log: withReview(emptyLog(), looked(c, 5)), now })).toBe(false);
    expect(offerLookBack({ due: 2, log: withReview(emptyLog(), looked(c, 20)), now })).toBe(true);
  });

  it('knows when you last looked back', () => {
    expect(lastLookedAt(emptyLog())).toBeNull();
    const log = withReview(withReview(emptyLog(), looked(call({ id: 'a' }), 30)), looked(call({ id: 'b' }), 4));
    expect(lastLookedAt(log)).toBe(ago(4));
  });

  it('names the calls up first on the card', () => {
    const card = lookBackCard([call({ ticker: 'TIDE' }), call({ ticker: 'KORA' }), call({ ticker: 'MRLN' })], 7);
    expect(card.body).toMatch(/^Your calls on TIDE, KORA and MRLN are a month old/);
    expect(card.body).toMatch(/Judge your reason, not the price/);
    expect(card.meta).toBe('about 3 min · 4 more after these');
    const one = lookBackCard([call({ ticker: 'TIDE' })], 1);
    expect(one.body).toMatch(/^Your call on TIDE is a month old or more\. Would you make it again\?/);
    expect(one.meta).toBe('about 1 min');
  });

  it('matches a review only to the exact call it was about', () => {
    const c = call({ at: ago(100) });
    const log = withReview(emptyLog(), looked(c, 10, 'different'));
    expect(reviewFor(log, c)?.verdict).toBe('different');
    expect(reviewFor(log, { ...c, at: ago(5) })).toBeNull(); // bought again since
    expect(reviewFor(log, { ...c, kind: 'sold' })).toBeNull();
    expect(lookedBackText(reviewFor(log, c)!, now)).toBe('Looked back 10 days ago · you see it differently now');
    expect(lookedBackText({ at: ago(0), verdict: 'same' }, now)).toBe('Looked back today · still holds');
  });

  it('My 10 says which stocks are due, or when your reasons were last checked', () => {
    const tide = call({ id: 't', ticker: 'TIDE', at: ago(180) });
    const mrln = call({ id: 'm', ticker: 'MRLN', at: ago(120) });
    const fresh = call({ id: 'f', ticker: 'NEWB', at: ago(5) });
    const kora = call({ id: 'k', ticker: 'KORA', kind: 'watchlist', at: ago(70) });
    const due = holdingsLookRow([tide, mrln, fresh, kora], emptyLog(), now)!;
    expect(due.tone).toBe('ok');
    expect(due.title).toBe('2 of your stocks are due a look-back');
    expect(due.body).toMatch(/^TIDE and MRLN — bought a month ago/);
    expect(due.action).toBe('Look back');
    const one = holdingsLookRow([tide, fresh], withReview(emptyLog(), looked(mrln, 3)), now)!;
    expect(one.title).toBe('TIDE is due a look-back');
    const log = withReview(withReview(emptyLog(), looked(tide, 20)), looked(mrln, 6, 'unsure'));
    const checked = holdingsLookRow([tide, mrln, fresh], log, now)!;
    expect(checked.tone).toBe('good');
    expect(checked.body).toBe('Last look-back: MRLN, 6 days ago — not sure yet. Next one in 25 days.');
    expect(checked.action).toBeUndefined();
    expect(holdingsLookRow([fresh, kora], emptyLog(), now)).toBeNull();
  });
});

describe('your notes, used (M3)', () => {
  const r = (id: string, kind: PastCall['kind'], verdict: 'same' | 'different' | 'unsure', d: number, lesson = `note ${id}`) =>
    review(call({ id, ticker: id.toUpperCase(), kind }), verdict, lesson, new Date(now.getTime() - d * 864e5));
  const log = [r('a', 'added', 'same', 5), r('b', 'added', 'different', 20), r('p', 'passed', 'same', 2), r('w', 'watchlist', 'unsure', 1),
    r('s', 'sold', 'different', 30), r('q', 'passed', 'same', 3, '')].reduce(withReview, emptyLog());

  it('gathers notes for future you, newest first, skipping answers with no note', () => {
    expect(futureNotes(log).map((n) => n.id)).toEqual(['w', 'p', 'a', 'b', 's']);
    expect(futureNotes(emptyLog())).toEqual([]);
  });

  it('shows the notes for the same kind of decision: this stock first, then same kind, changed minds first', () => {
    expect(notesFor(log, 'buy').notes.map((n) => n.id)).toEqual(['b', 'a']);
    expect(notesFor(log, 'buy', undefined, 5).notes.map((n) => n.id)).toEqual(['b', 'a', 's']); // a changed mind travels; a held pass doesn't
    expect(notesFor(log, 'pass').notes.map((n) => n.id)).toEqual(['w', 'p']);
    expect(notesFor(log, 'sell', 'a').notes.map((n) => n.id)).toEqual(['a', 'b']);
    expect(notesFor(log, 'sell').total).toBe(5);
    expect(notesFor(emptyLog(), 'sell')).toEqual({ notes: [], total: 0 });
  });

  it('says where a note came from', () => {
    expect(noteSource({ ticker: 'TIDE', kind: 'added', verdict: 'different', at: ago(21) }, now)).toBe('TIDE · a buy you see differently now · 3 weeks ago');
    expect(noteSource({ ticker: 'HALO', kind: 'sold', verdict: 'same', at: ago(0) }, now)).toBe('HALO · a sale you stand by · today');
    expect(noteSource({ ticker: 'HALO', kind: 'sold', verdict: 'same', at: ago(0) }, now, false)).toBe('A sale you stand by · today');
  });

  it('reads themes from your own words', () => {
    expect(reasonThemes('Too much debt for a company that barely makes money.')).toEqual(['debt', 'numbers']);
    expect(reasonThemes('Good business, but the price feels high. Wait for next results.')).toEqual(['price', 'results']);
    expect(reasonThemes('I don’t really understand what it does')).toEqual(['understand']);
    expect(reasonThemes('gut feeling')).toEqual([]);
  });

  it('finds what your reasons keep coming back to — only with 2+ reasons and a theme in at least half', () => {
    const calls = [
      call({ id: '1', kind: 'passed', reason: 'Too much debt for a company that barely makes money.' }),
      call({ id: '2', kind: 'passed', reason: 'It borrows too much to buy land.' }),
      call({ id: '3', kind: 'passed' }),
      call({ id: '4', kind: 'added', reason: 'Strong moat' }),
      call({ id: '5', kind: 'watchlist', reason: 'price feels high' }),
      call({ id: '6', kind: 'watchlist', reason: 'want next results' }),
    ];
    expect(callPatterns(calls, emptyLog())).toEqual([
      { id: 'passed-debt', text: 'Most of your passes come down to debt', detail: 'Both passes you wrote a reason for mention it.' },
    ]);
    const three = [...calls, call({ id: '7', kind: 'passed', reason: 'Too expensive' })];
    expect(callPatterns(three, emptyLog())[0]!.detail).toBe('2 of the 3 passes you wrote a reason for mention it.');
    // Ties go to the first theme in the list; one reason per call counts once.
    expect(callPatterns([call({ id: '1', kind: 'added', reason: 'cash cash cash' }), call({ id: '2', kind: 'added', reason: 'growth' })], emptyLog())[0]!.text)
      .toBe('Most of your buys rest on the numbers');
  });

  it('says how your calls have held up once you have looked back at 3+', () => {
    expect(callPatterns([], log).map((p) => p.id)).toEqual([]); // 2 of 6 same, 1 changed buy, 1 changed sale: nothing to say yet
    const changed = [r('a', 'added', 'different', 5), r('b', 'added', 'different', 6), r('c', 'added', 'same', 7)].reduce(withReview, emptyLog());
    expect(callPatterns([], changed)).toEqual([expect.objectContaining({ id: 'changed', text: 'You changed your mind on 2 of 3 buys' })]);
    const held = [r('a', 'added', 'same', 5), r('b', 'passed', 'same', 6), r('c', 'watchlist', 'same', 7), r('d', 'added', 'unsure', 7)].reduce(withReview, emptyLog());
    expect(callPatterns([], held)).toEqual([expect.objectContaining({ id: 'holds', text: 'You’d make 3 of your 4 calls again' })]);
  });

  it('works on the demo: your passes come down to debt', () => {
    expect(callPatterns(pastCalls(demoHistory, demoPortfolio), emptyLog()).map((p) => p.text)).toEqual(['Most of your passes come down to debt']);
  });
});

describe('copy never reads as advice or a price call (M4)', () => {
  const ADVICE = /\b(you should|must (buy|sell)|buy now|sell now|will (go up|rise|win)|guarantee\w*|before the market|beat the market)\b/i;
  const kinds = ['added', 'watchlist', 'passed', 'sold'] as const;
  const verdicts = ['same', 'different', 'unsure'] as const;

  it('every follow-up, for every kind of call and answer', () => {
    for (const kind of kinds) for (const v of verdicts) {
      const f = followUp({ kind, ticker: 'TIDE', reason: 'x', slot: kind === 'added' ? 1 : undefined }, v);
      expect(`${f.title} ${f.body} ${f.next?.label ?? ''}`).not.toMatch(ADVICE);
    }
  });

  it('every round summary', () => {
    const r = (verdict: (typeof verdicts)[number]) => review({ id: verdict, ticker: 'T', name: 'T', kind: 'added', at: now.toISOString() } as PastCall, verdict, '', now);
    for (const set of [[r('same')], [r('different')], [r('unsure')], [r('same'), r('unsure')], [r('same'), r('different'), r('unsure')]]) {
      expect(Object.values(roundSummary(set)).join(' ')).not.toMatch(ADVICE);
    }
  });
});
