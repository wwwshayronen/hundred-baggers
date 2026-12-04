import { describe, expect, it } from 'vitest';
import { demoReport, demoTide } from '../api/demoData.ts';
import { compareReports, headline, rowWinner } from './compare.ts';

describe('compare', () => {
  it('decides each number by its grade, not its size', () => {
    expect(rowWinner({ text: '$640M', grade: 'good' }, { text: '$910M', grade: 'good' })).toBeNull();
    expect(rowWinner({ text: '31%', grade: 'good' }, { text: '18%', grade: 'ok' })).toBe('a');
    expect(rowWinner({ text: '−$42M', grade: 'ok' }, { text: '$61M', grade: 'good' })).toBe('b');
    expect(rowWinner({ text: '—', grade: null }, { text: '9%', grade: 'ok' })).toBeNull();
  });

  it('compares two demo reports section by section', () => {
    const c = compareReports(demoReport, demoTide);
    expect(c.groups.map((g) => g.id)).toEqual(['growth', 'profitability', 'safety', 'price', 'owners']);
    const rows = c.groups.flatMap((g) => g.rows);
    expect(rows).toHaveLength(10);
    expect(rows.find((r) => r.key === 'revenueGrowth')!.winner).toBe('a');
    expect(rows.find((r) => r.key === 'shareCount')!.winner).toBe('b');
    expect(rows.find((r) => r.key === 'marketCap')!.winner).toBeNull();
    expect(c.tally.a + c.tally.b + c.tally.even).toBe(10);
    expect(c.tally).toEqual({ a: 3, b: 1, even: 6 });
    expect(c.checks.a).toEqual({ pass: 5, total: 7 });
    expect(c.checks.b).toEqual({ pass: 4, total: 7 });
    expect(c.fitWinner).toBe('b');
  });

  it('writes a plain headline', () => {
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 3, b: 1, even: 6 })).toBe('A looks stronger on 3 of 10 numbers, B on 1 — 6 even.');
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 1, b: 4, even: 0 })).toBe('B looks stronger on 4 of 5 numbers, A on 1.');
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 2, b: 2, even: 1 })).toBe('Neck and neck: each looks stronger on 2 of 5 numbers.');
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 0, b: 0, even: 0 })).toMatch(/Not enough/);
  });
});
