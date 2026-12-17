import { describe, expect, it } from 'vitest';
import type { Chapter, TipRequest } from '@hb/shared';
import { buildStockFile, currentCall, fitOn, momentDate, showAllLabel, thenNow, tipFor, type FileInput } from './stockFile.ts';

const now = new Date('2026-12-17T10:00:00Z');
const ago = (d: number) => new Date(now.getTime() - d * 864e5).toISOString();
const ch = (day: number, daysAgo: number, change = 0, extra: Partial<Chapter> = {}): Chapter => ({
  day, date: ago(daysAgo).slice(0, 10), addedAt: ago(daysAgo), title: `Dive ${day}`, body: '', findings: [], scoreChange: change, ...extra,
});
const report = (over: Partial<FileInput['report']> = {}): FileInput['report'] => ({
  id: 'r1', ticker: 'TIDE', createdAt: ago(120), fitScore: 8.2, status: 'new',
  chapters: [ch(1, 120), ch(2, 90, 0.5, { answer: 'Founders bought more.' }), ch(3, 10, 0.6)], ...over,
});

describe('fitOn / thenNow', () => {
  it('reads the fit score as it stood on the day of the call', () => {
    const r = report();
    expect(fitOn(r, ago(100))).toBe(7.1);
    expect(fitOn(r, ago(50))).toBe(7.6);
    expect(fitOn(r, ago(1))).toBe(8.2);
  });
  it('compares then and now, counting dives since the call', () => {
    const t = thenNow(report(), { kind: 'added', at: ago(100) }, now)!;
    expect(t).toMatchObject({ then: 7.1, now: 8.2, dives: 2, tone: 'good' });
    expect(t.text).toBe('Fit 7.1 when you bought it (3 months ago), 8.2 now after 2 deep dives — the case got stronger.');
  });
  it('says when the case is unchanged or weaker', () => {
    expect(thenNow(report(), { kind: 'passed', at: ago(1) }, now)!.text).toBe('Fit 8.2 when you passed (yesterday), 8.2 now — about the same case.');
    const weaker = report({ fitScore: 6, chapters: [ch(1, 60), ch(2, 5, -1)] });
    expect(thenNow(weaker, { kind: 'watchlist', at: ago(30) }, now)!.tone).toBe('bad');
  });
  it('is nothing without a call', () => expect(thenNow(report(), null, now)).toBeNull());
});

describe('currentCall', () => {
  it('prefers your 10, then a sell, then a soft call', () => {
    expect(currentCall({ report: report(), holding: { addedAt: ago(100) } })).toEqual({ kind: 'added', at: ago(100) });
    expect(currentCall({ report: report({ status: 'watchlist', sold: { at: ago(5), addedAt: ago(100), reason: 'big-gain' }, decidedAt: ago(5) }) }))
      .toEqual({ kind: 'sold', at: ago(5) });
    expect(currentCall({ report: report({ status: 'passed', decidedAt: ago(3) }) })).toEqual({ kind: 'passed', at: ago(3) });
    expect(currentCall({ report: report({ status: 'researching', decidedAt: ago(3) }) })).toBeNull();
    expect(currentCall({ report: report({ status: 'passed', decidedAt: 'soon' }) })).toBeNull();
  });
});

describe('buildStockFile', () => {
  it('has only Claude’s research when you haven’t done anything', () => {
    const f = buildStockFile({ report: report() }, now);
    expect(f.mine).toBe(0);
    expect(f.moments.map((m) => m.kind)).toEqual(['dive', 'dive', 'researched']);
    expect(f.moments[2]!.detail).toBe('First look · fit 7.1');
    expect(f.moments[1]).toMatchObject({ day: 2, change: 0.5, detail: 'Founders bought more.', tone: 'good' });
    expect(f.thenNow).toBeNull();
  });

  it('puts a holding’s whole story in order, newest first, with your words', () => {
    const f = buildStockFile({
      report: report({ status: 'added' }),
      holding: {
        addedAt: ago(100), note: 'Ports keep paying for this.',
        storyCheck: { at: ago(40), keep: ['good', 'good', 'unsure'], rethink: ['good'] },
        kept: [{ at: ago(20), reason: 'price-drop' }, { at: ago(15), reason: 'need-money', part: true }],
      },
      review: { at: ago(5), verdict: 'same', kind: 'added', lesson: 'Drops are noise here.' },
    }, now);
    expect(f.moments.map((m) => m.kind)).toEqual(['lookback', 'dive', 'kept', 'kept', 'story', 'dive', 'call', 'researched']);
    expect(f.mine).toBe(5);
    const callM = f.moments.find((m) => m.kind === 'call')!;
    expect(callM.quote).toEqual({ label: 'Why you bought it', text: 'Ports keep paying for this.' });
    const story = f.moments.find((m) => m.kind === 'story')!;
    expect(story.tone).toBe('ok');
    expect(story.detail).toMatch(/3 of 4 parts still holding$/);
    expect(f.moments[2]!.title).toBe('You sold part and kept the rest');
    expect(f.moments[3]!.detail).toBe('The reason then: the price dropped a lot');
    expect(f.moments[0]).toMatchObject({ detail: 'Yes — I’d still buy it', tone: 'good', quote: { label: 'Your note for future you', text: 'Drops are noise here.' } });
    expect(f.thenNow?.then).toBe(7.1);
  });

  it('shows a sale as a buy and a sell', () => {
    const f = buildStockFile({ report: report({ status: 'watchlist', decidedAt: ago(5), decisionNote: 'Sold — the story broke. Lost the big client.', sold: { at: ago(5), addedAt: ago(100), reason: 'story-broke' } }) }, now);
    const mine = f.moments.filter((m) => m.mine);
    expect(mine.map((m) => m.kind)).toEqual(['sold', 'call']);
    expect(mine[0]!.quote).toEqual({ label: 'Why you sold', text: 'The story broke. Lost the big client.' });
    expect(f.call?.kind).toBe('sold');
  });

  it('notes a call with no reason, and a pass', () => {
    const f = buildStockFile({ report: report({ status: 'passed', decidedAt: ago(2) }) }, now);
    expect(f.moments[0]).toMatchObject({ kind: 'call', title: 'You passed on it', detail: 'No reason written down' });
  });

  it('includes the tip that brought it to you', () => {
    const tip: TipRequest = { key: 'tidewater', query: 'Tidewater', askedAt: ago(125), answeredAt: ago(120),
      answer: { verdict: 'researched', answer: '…', reportId: 'r1', ticker: 'TIDE', date: ago(120).slice(0, 10) } };
    const f = buildStockFile({ report: report(), tips: [tip] }, now);
    expect(f.moments.at(-1)).toMatchObject({ kind: 'tip', mine: true, detail: 'Claude answered 4 months ago: could fit' });
    expect(f.mine).toBe(1);
  });

  it('skips broken dates instead of failing', () => {
    const f = buildStockFile({ report: report({ status: 'watchlist', decidedAt: 'x' }), holding: null, review: { at: 'nope', verdict: 'same', kind: 'added' } }, now);
    expect(f.mine).toBe(0);
  });
});

describe('tipFor', () => {
  const t = (over: Partial<TipRequest>): TipRequest => ({ key: 'k', query: 'q', askedAt: ago(1), ...over });
  it('matches by report, then ticker, then the key you typed', () => {
    expect(tipFor({ id: 'r1', ticker: 'TIDE' }, [t({ key: 'a', answer: { verdict: 'researched', answer: '', reportId: 'r1', date: '2026-01-01' } })])?.key).toBe('a');
    expect(tipFor({ id: 'r1', ticker: 'TIDE' }, [t({ key: 'b', answer: { verdict: 'not-a-fit', answer: '', ticker: 'tide', date: '2026-01-01' } })])?.key).toBe('b');
    expect(tipFor({ id: 'r1', ticker: 'TIDE' }, [t({ key: 'tide' })])?.key).toBe('tide');
    expect(tipFor({ id: 'r1', ticker: 'TIDE' }, [t({ key: 'other' })])).toBeUndefined();
  });
});

describe('labels', () => {
  it('only offers Show all when there is more', () => {
    expect(showAllLabel(4)).toBeNull();
    expect(showAllLabel(7)).toBe('Show all 7 moments');
  });
  it('drops the year this year', () => {
    expect(momentDate('2026-12-03T12:00:00Z', now)).toBe('Dec 3');
    expect(momentDate('2025-12-03T12:00:00Z', now)).toBe('Dec 3, 2025');
  });
});
