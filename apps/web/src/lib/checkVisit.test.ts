import { describe, expect, it } from 'vitest';
import type { PortfolioItem } from '../api/types.ts';
import { demoPortfolio } from '../api/demoData.ts';
import { emptyLog, pastCalls, review, withReview } from './lookBack.ts';
import { checkVisit, leftOver, minutes, needsLine, readVisitDraft, resultLine, startAt, visitRow, visitSummary, type StockResult } from './checkVisit.ts';

const now = new Date('2026-12-29T10:00:00Z');
const ago = (d: number) => new Date(now.getTime() - d * 864e5).toISOString();
const h = (slot: number, over: Partial<PortfolioItem> = {}): PortfolioItem => ({
  slot, ticker: `T${slot}`, name: `Stock ${slot}`, reportId: `r${slot}`, addedAt: ago(10), note: 'my reason', fitScore: 7, oneLiner: '', sector: '', ...over,
});

describe('the check-up visit', () => {
  it('names each stock once, with everything it needs, the due story first', () => {
    const v = checkVisit(demoPortfolio, emptyLog());
    expect(v.map((s) => s.ticker)).toEqual(['TIDE', 'PNTR', 'MRLN', 'BRSK', 'OKRA', 'VELA']);
    expect(new Set(v.map((s) => s.slot)).size).toBe(v.length);
    expect(v[0]!.needs).toEqual(['story', 'look']);
    expect(v[1]).toMatchObject({ needs: ['reason', 'look'], weak: 4.7 });
    expect(needsLine(v[0]!)).toBe('Its story · buy it again?');
    expect(minutes(v[0]!)).toBe(3);
  });

  it('leaves out stocks that need nothing, also the weakest fit', () => {
    expect(checkVisit([h(1), h(2, { fitScore: 3 })], emptyLog(), now)).toEqual([]);
    expect(visitRow([])).toBeNull();
  });

  it('is empty once every part is answered', () => {
    const items = [h(1, { note: ' ', addedAt: ago(200) }), h(2, { addedAt: ago(40) })];
    expect(checkVisit(items, emptyLog(), now).map((s) => s.needs)).toEqual([['reason', 'story', 'look'], ['look']]);
    const done = items.map((x) => ({ ...x, note: 'why', storyCheck: { at: ago(0), keep: [], rethink: [] } }));
    const log = pastCalls([], done).reduce((l, c) => withReview(l, review(c, 'same', '', now)), emptyLog());
    expect(checkVisit(done, log, now)).toEqual([]);
  });

  it('starts where you tapped and keeps the rest in order', () => {
    const v = checkVisit(demoPortfolio, emptyLog());
    expect(startAt(v, 2).map((s) => s.ticker)).toEqual(['MRLN', 'TIDE', 'PNTR', 'BRSK', 'OKRA', 'VELA']);
    expect(startAt(v, 99)).toEqual(v);
  });

  it('is one to-do on My 10', () => {
    expect(visitRow(checkVisit(demoPortfolio, emptyLog()))).toEqual({
      title: '6 stocks are ready for a check-up',
      body: 'TIDE, PNTR, MRLN and 3 more, one at a time: write down why you own it, see if its story is still true and say if you’d buy it again.',
      action: 'Start with TIDE', meta: '2–3 min a stock · stop whenever you like',
    });
    expect(visitRow(checkVisit([h(1, { addedAt: ago(40) })], emptyLog(), now))).toEqual({
      title: 'T1 is ready for a check-up', body: 'Say if you’d buy it again.', action: 'Check up on T1', meta: 'About 1 min',
    });
  });
});

describe('the end of a visit', () => {
  const r = (over: Partial<StockResult>): StockResult => ({ slot: 1, ticker: 'AAA', needs: ['reason', 'story', 'look'], ...over });
  const good = { keep: ['good' as const], rethink: ['good' as const] };

  it('says what you found and what still waits', () => {
    expect(resultLine(r({ reason: true, story: good, look: 'same' }))).toEqual({ tone: 'good', text: 'Reason written · story still holds · you’d buy it again' });
    expect(resultLine(r({ story: { keep: ['bad'], rethink: [] } }))).toEqual({ tone: 'bad', text: 'Part of the story broke · still to do: your reason, buy it again?' });
    expect(resultLine(r({}))).toMatchObject({ tone: 'none' });
    expect(leftOver(r({ look: 'unsure' }))).toEqual(['reason', 'story']);
  });

  it('sums up without telling you to sell', () => {
    expect(visitSummary([r({})]).title).toBe('Nothing answered this time');
    const calm = visitSummary([r({ reason: true, story: good, look: 'same' })]);
    expect(calm.title).toBe('You checked up on AAA');
    expect(calm.body).toMatch(/^Nothing here asks you to do anything/);
    const mixed = visitSummary([r({ reason: true, story: good, look: 'different' }), r({ ticker: 'BBB', reason: true }), r({ ticker: 'CCC' })]);
    expect(mixed.title).toBe('You checked up on 2 stocks');
    expect(mixed.body).toBe('Give AAA some thought. A doubt isn’t a reason to sell today: re-read why you bought first. BBB and CCC still have something open, saved for next time.');
  });
});

describe('half-typed answers', () => {
  const d = { reportId: 'r1', addedAt: ago(10), at: ago(2), note: 'because', look: 'same', lesson: '' };
  it('come back for the same stock only, for a month', () => {
    expect(readVisitDraft(d, h(1), now.getTime())).toEqual({ note: 'because', look: 'same', lesson: '' });
    expect(readVisitDraft(d, h(1, { reportId: 'other' }), now.getTime())).toBeNull();
    expect(readVisitDraft({ ...d, at: ago(31) }, h(1), now.getTime())).toBeNull();
    expect(readVisitDraft({ ...d, look: 'x', note: 3 }, h(1), now.getTime())).toEqual({ note: '', look: null, lesson: '' });
    expect(readVisitDraft('nope', h(1))).toBeNull();
  });
});
