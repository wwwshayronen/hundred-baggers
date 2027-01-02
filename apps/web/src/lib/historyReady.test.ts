import { describe, expect, it } from 'vitest';
import type { TipAnswer, TipRequest } from '@hb/shared';
import { readyRows } from './historyReady.ts';

const answer: TipAnswer = { verdict: 'not-a-fit', answer: 'No.', date: '2026-12-10', name: 'Zephyr Hydrogen' };
const tip = (key: string, more: Partial<TipRequest> = {}): TipRequest => ({ key, query: key, askedAt: '2026-12-09T10:00:00Z', ...more });

describe('ready for you, at the top of History', () => {
  it('is empty when nothing is new or ready', () => {
    const read = tip('read', { answer, seenAt: '2026-12-11T10:00:00Z' });
    expect(readyRows({ tips: [], waiting: 0, due: 0 })).toEqual([]);
    expect(readyRows({ tips: [read, tip('waiting')], waiting: 0, due: 0 })).toEqual([]);
  });

  it('opens a single new answer directly, and the list when there are more', () => {
    const one = readyRows({ tips: [tip('zephyr', { answer })], waiting: 0, due: 0 });
    expect(one).toEqual([{ key: 'tips', text: 'Answer on Zephyr Hydrogen', note: 'New', tipKey: 'zephyr' }]);
    const two = readyRows({ tips: [tip('a', { answer }), tip('b', { answer }), tip('c')], waiting: 0, due: 0 })[0]!;
    expect(two.text).toBe('Answers on 2 of your tips');
    expect(two.tipKey).toBeUndefined();
  });

  it('puts the answer you asked for first and says how long the rest takes', () => {
    const rows = readyRows({ tips: [tip('zephyr', { answer })], waiting: 12, due: 7 });
    expect(rows.map((r) => r.key)).toEqual(['tips', 'waiting', 'lookback']);
    expect(rows[1]).toMatchObject({ text: '12 earlier picks to decide on', note: '2 min' });
    expect(rows[2]).toMatchObject({ text: '7 calls to look back on', note: '3 min' });
  });

  it('counts one as one', () => {
    expect(readyRows({ tips: [], waiting: 1, due: 1 }).map((r) => `${r.text} · ${r.note}`))
      .toEqual(['1 earlier pick to decide on · 1 min', '1 call to look back on · 1 min']);
  });
});
