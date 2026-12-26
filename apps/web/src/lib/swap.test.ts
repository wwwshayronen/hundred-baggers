import { describe, expect, it } from 'vitest';
import { callReason, readSold, soldLine, soldReasonText, soldRecord, swapWhy } from './sellCheck.ts';
import { leavingLine, swapFit, swapHint, swapNote, swapReasons, weakestFirst } from './swap.ts';

const now = Date.parse('2026-12-17T10:00:00Z');
const ago = (d: number) => new Date(now - d * 864e5).toISOString();

describe('choosing who leaves', () => {
  it('puts the weakest fit first and never calls a stock without a score the weakest', () => {
    const list = [{ t: 'A', fitScore: 8 }, { t: 'B', fitScore: null }, { t: 'C', fitScore: 4.7 }, { t: 'D', fitScore: null }];
    expect(weakestFirst(list).map((h) => h.t)).toEqual(['C', 'A', 'B', 'D']);
  });
  it('says plainly when the new stock scores lower, about the same, or higher', () => {
    const nwnd = { ticker: 'NWND', fitScore: 7.4 };
    expect(swapFit(nwnd, { ticker: 'TIDE', fitScore: 8.2 })).toEqual({ tone: 'bad', text: 'NWND has the lower 100× fit: 7.4 against 8.2. You’d be swapping out the stronger case.' });
    expect(swapFit(nwnd, { ticker: 'MRLN', fitScore: 7.1 }).tone).toBe('ok');
    expect(swapFit(nwnd, { ticker: 'SAME', fitScore: 7.4 }).text).toMatch(/^Both have the same 100× fit/);
    expect(swapFit(nwnd, { ticker: 'PNTR', fitScore: 4.7 })).toEqual({ tone: 'good', text: 'NWND has the higher 100× fit: 7.4 against 4.7.' });
    expect(swapFit(nwnd, { ticker: 'GONE', fitScore: null }).text).toMatch(/no fit score to compare/);
  });
  it('sums up how long you held it and the times you nearly sold', () => {
    expect(leavingLine({ addedAt: ago(0.1) }, now)).toBe('Added to your 10 today');
    expect(leavingLine({ addedAt: ago(100), kept: [{ at: ago(9), reason: 'price-drop' }] }, now)).toBe('In your 10 for 3 months · you nearly sold it once and kept it');
  });
});

describe('why it leaves', () => {
  it('writes a note every list reads like a sale', () => {
    expect(swapNote('NWND', null)).toBe('Sold — swapped for NWND.');
    expect(swapNote('NWND', 'better-idea')).toBe('Sold — swapped for NWND: it looked stronger.');
    expect(swapNote('NWND', 'unsure')).toBe('Sold — swapped for NWND: I’m just not sure about it anymore.');
    expect(soldReasonText(swapNote('NWND', 'price-drop'))).toBe('Swapped for NWND: the price dropped a lot.');
  });
  it('gives just the reason back where the swap is already named', () => {
    expect(swapWhy(swapNote('NWND', 'better-idea'), 'NWND')).toBe('It looked stronger.');
    expect(swapWhy(swapNote('NWND', null), 'NWND')).toBe('');
  });
  it('offers the longer check only for a price drop or a doubt', () => {
    expect(swapReasons('NWND').filter((r) => swapHint(r.id, 'TIDE').check).map((r) => r.id)).toEqual(['price-drop', 'unsure']);
  });
});

describe('what a sale keeps', () => {
  const holding = {
    addedAt: ago(100), note: ' Ports keep paying. ', storyCheck: { at: ago(40), keep: ['good' as const], rethink: ['unsure' as const] },
    kept: [{ at: ago(20), reason: 'price-drop' }],
  };
  it('takes the holding’s history along and survives a round trip', () => {
    const s = soldRecord('better-idea', holding, { why: 'Sold — swapped for NWND.', swappedFor: 'NWND' }, now)!;
    expect(s).toEqual({ at: ago(0), addedAt: ago(100), reason: 'better-idea', note: 'Ports keep paying.', why: 'Sold — swapped for NWND.',
      storyCheck: holding.storyCheck, kept: holding.kept, swappedFor: 'NWND' });
    expect(readSold(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(soldLine(s, now)).toBe('You swapped it for NWND today, after 3 months');
  });
  it('never stores an undefined field (Firestore refuses those)', () => {
    const s = soldRecord('unsure', { addedAt: ago(1), note: '' }, {}, now)!;
    expect(Object.values(s).includes(undefined as never)).toBe(false);
  });
  it('reads older sales, drops broken extras, and refuses what isn’t a sale', () => {
    const old = { at: ago(5), addedAt: ago(9), reason: 'unsure' };
    expect(readSold(old)).toEqual(old);
    expect(readSold({ ...old, kept: [null, { at: 3 }], storyCheck: { at: ago(1) }, note: 7, swappedFor: '' })).toEqual(old);
    expect(readSold({ at: ago(5) })).toBeUndefined();
    expect(readSold(null)).toBeUndefined();
  });
  it('labels your words by what they are, even after a later call', () => {
    const sold = { at: ago(5), addedAt: ago(9), reason: 'unsure' };
    expect(callReason({ decisionNote: 'Sold — the price dropped a lot.', sold })).toEqual({ label: 'Why you sold', text: 'The price dropped a lot.' });
    expect(callReason({ decisionNote: 'Too much debt', sold })).toEqual({ label: 'Your reason', text: 'Too much debt' });
    expect(callReason({ sold })).toBeNull();
  });
});
