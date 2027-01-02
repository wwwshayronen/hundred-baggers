import { describe, expect, it } from 'vitest';
import type { SoldRecord } from '@hb/shared';
import { standOf, whatNext, type NextStep } from './compareNext.ts';

type Stock = Parameters<typeof standOf>[0];
const stock = (ticker: string, fitScore: number, more: Partial<Stock> = {}): Stock => ({ id: ticker.toLowerCase(), ticker, fitScore, status: 'new', ...more });
/** Your 10: these ids first, then strangers up to `n`. */
const ten = (n: number, ...ids: string[]) => Array.from({ length: n }, (_, i) => ({ reportId: ids[i] ?? `x${i}`, slot: i + 1 }));
const labels = (s: NextStep[]) => s.map((x) => x.label);
const sale = (swappedFor?: string): SoldRecord => ({ at: '2026-12-31T10:00:00Z', addedAt: '2026-06-01T10:00:00Z', reason: 'better-idea', swappedFor });

describe('where each one stands with you', () => {
  it('trusts your 10 over the saved call', () => {
    expect(standOf(stock('A', 8, { status: 'watchlist' }), ten(1, 'a'))).toBe('own');
    expect(standOf(stock('A', 8), [])).toBe('open');
    expect(standOf(stock('A', 8, { status: 'passed' }), [])).toBe('passed');
    expect(standOf(stock('A', 8, { status: 'researching' }), [])).toBe('dig');
    expect(standOf(stock('A', 8, { status: 'watchlist', sold: sale() }), [])).toBe('sold');
  });
});

describe('you own one of them', () => {
  const nwnd = stock('NWND', 7.4);
  const tide = stock('TIDE', 8.2, { status: 'added' });
  it('offers the free slot before anything has to leave', () => {
    const n = whatNext(nwnd, tide, ten(6, 'tide'));
    expect(n.title).toBe('You don’t have to choose');
    expect(n.lead).toMatchObject({ kind: 'add', side: 'a', label: 'Add NWND to your 10', hint: 'You have 4 free slots' });
    expect(n.lead).not.toHaveProperty('out');
    expect(labels(n.more)).toEqual(['Watch NWND', 'Swap TIDE for NWND']);
  });
  it('reads the same whichever side is which', () => {
    const n = whatNext(tide, nwnd, ten(6, 'tide'));
    expect(n.lead).toMatchObject({ kind: 'add', side: 'b' });
  });
  it('full, and the new one is clearly closer: the swap, with the sell check one tap away', () => {
    const n = whatNext(stock('NEW', 8.1), stock('OLD', 5.9), ten(10, 'x', 'old'));
    expect(n.lead).toMatchObject({ kind: 'add', side: 'a', out: 'old', label: 'Swap OLD for NEW' });
    expect(n.more.at(-1)).toMatchObject({ kind: 'sell', slot: 2 });
  });
  it('full, and yours is closer or it’s a near tie: never leads with a swap', () => {
    const lower = whatNext(stock('NEW', 7), stock('OLD', 8.2), ten(10, 'old'));
    expect(lower.title).toBe('OLD is the closer fit, and you own it');
    const near = whatNext(stock('NEW', 8.3), stock('OLD', 8.2), ten(10, 'old'));
    expect(near.title).toBe('Too close to be worth a swap');
    for (const n of [lower, near]) expect(n.lead?.kind).toBe('watch');
  });
  it('a partial or weak fit isn’t pushed just because there’s room', () => {
    const n = whatNext(stock('NEW', 5.6), stock('OLD', 4.2), ten(3, 'old'));
    expect(n.title).toBe('NEW fits better, but only in part');
    expect(n.lead?.kind).toBe('watch');
  });
  it('doesn’t argue with a call you’ve made, and shows your words', () => {
    const n = whatNext(stock('NEW', 9, { status: 'passed', decisionNote: 'Too risky for me.' }), stock('OLD', 6), ten(3, 'old'));
    expect(n.lead).toBeNull();
    expect(n.why).toMatch(/^You already passed on NEW\./);
    expect(n.notes).toEqual([{ side: 'a', label: 'Your reason · NEW', text: 'Too risky for me.' }]);
    expect(whatNext(stock('NEW', 9, { status: 'researching' }), stock('OLD', 6), ten(3, 'old')).lead).toBeNull();
  });
  it('once you’re watching it, adding is still there but no longer the green button', () => {
    const n = whatNext(stock('NWND', 7.4, { status: 'watchlist', decisionNote: 'Waiting for results.' }), tide, ten(6, 'tide'));
    expect(n.lead).toBeNull();
    expect(labels(n.more)).toEqual(['Add NWND to your 10', 'Swap TIDE for NWND']);
  });
  it('right after the swap it doesn’t offer to undo it', () => {
    const n = whatNext(stock('NWND', 7.4, { status: 'added' }), stock('TIDE', 8.2, { status: 'watchlist', sold: sale('NWND') }), ten(6, 'nwnd'));
    expect(n.title).toBe('You swapped TIDE for NWND');
    expect(n.lead).toBeNull();
    expect(n.more).toEqual([]);
    expect(n.notes).toEqual([]);
    const said = whatNext(stock('NWND', 7.4), stock('TIDE', 8.2, { status: 'watchlist', sold: sale('NWND'), decisionNote: 'Sold — swapped for NWND: it looked stronger.' }), ten(6, 'nwnd'));
    expect(said.notes).toEqual([{ side: 'b', label: 'Why you swapped', text: 'It looked stronger.' }]);
  });
});

describe('you own both, or neither', () => {
  it('both: their stories, not their scores', () => {
    const n = whatNext(stock('A', 8), stock('B', 4), ten(4, 'a', 'b'));
    expect(n.lead).toBeNull();
    expect(n.more.map((s) => [s.kind, 'slot' in s && s.slot])).toEqual([['story', 1], ['story', 2]]);
  });
  it('neither: leads with the clearly closer, good fit', () => {
    const n = whatNext(stock('A', 5.6), stock('B', 7.4), ten(6));
    expect(n.lead).toMatchObject({ kind: 'add', side: 'b' });
    expect(labels(n.more)).toEqual(['Watch B', 'Watch A', 'Pass on A']);
  });
  it('neither: a near tie leaves it to you', () => {
    const n = whatNext(stock('A', 7), stock('B', 7.4, { status: 'watchlist' }), ten(10));
    expect(n.lead).toBeNull();
    expect(n.why).toMatch(/Your 10 is full/);
    expect(labels(n.more)).toEqual(['Add A to your 10', 'Add B to your 10', 'Watch A']);
  });
  it('a full point apart counts as clear despite rounding noise', () => {
    expect(whatNext(stock('A', 8.1), stock('B', 7.1), []).title).toBe('A is the closer fit');
  });
});
