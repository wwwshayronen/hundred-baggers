import { describe, expect, it } from 'vitest';
import { demoReport, demoTide } from '../api/demoData.ts';
import type { Grade, MetricKey, Report } from '@hb/shared';
import { compareReports, headline, rowWinner, tooClose, whatItMeans } from './compare.ts';

describe('compare', () => {
  it('decides each number by its grade, not its size', () => {
    expect(rowWinner({ text: '$640M', grade: 'good' }, { text: '$910M', grade: 'good' })).toBeNull();
    expect(rowWinner({ text: '31%', grade: 'good' }, { text: '18%', grade: 'ok' })).toBe('a');
    expect(rowWinner({ text: '−$42M', grade: 'ok' }, { text: '$61M', grade: 'good' })).toBe('b');
    expect(rowWinner({ text: '—', grade: null }, { text: '9%', grade: 'ok' })).toBeNull();
  });

  it('puts the numbers that differ first and keeps the even ones apart', () => {
    const c = compareReports(demoReport, demoTide);
    expect(c.apart.map((r) => [r.key, r.winner])).toEqual([
      ['revenueGrowth', 'a'], ['netCash', 'a'], ['shareCount', 'b'], ['insiderOwnership', 'a'],
    ]);
    expect(c.apart.every((r) => r.meaning)).toBe(true);
    expect(c.even).toHaveLength(6);
    expect(c.even.map((r) => r.key)).toContain('marketCap');
    expect(c.missing).toEqual([]);
    expect(c.tally).toEqual({ a: 3, b: 1, even: 6 });
    expect(c.checks.a).toEqual({ pass: 5, total: 7 });
    expect(c.checks.b).toEqual({ pass: 4, total: 7 });
    expect(c.fitWinner).toBe('b');
    expect(c.twist).toMatch(/^\w+ still has the higher 100× fit/);
    expect(compareReports({ ...demoReport, fitScore: 9 }, demoTide).twist).toBeNull();
  });

  it('gives the same answer whichever company comes first', () => {
    const ab = compareReports(demoReport, demoTide);
    const ba = compareReports(demoTide, demoReport);
    expect(ba.tally).toEqual({ a: ab.tally.b, b: ab.tally.a, even: ab.tally.even });
    expect(ba.apart.map((r) => r.meaning)).toEqual(ab.apart.map((r) => r.meaning));
  });

  const withMetric = (r: Report, key: MetricKey, value: number | null, grade: Grade): Report => ({
    ...r, sections: r.sections.map((s) => ({ ...s, metrics: s.metrics.map((m) => (m.key === key ? { ...m, value, grade } : m)) })),
  });

  it('calls a hair either side of a line even, not stronger', () => {
    const c = compareReports(withMetric(demoReport, 'grossMargin', 49.95, 'ok'), withMetric(demoTide, 'grossMargin', 50.99, 'good'));
    const row = c.even.find((r) => r.key === 'grossMargin')!;
    expect(row.close).toBe(true);
    expect(row.winner).toBeNull();
    expect(c.tally.even).toBe(6);
    expect(tooClose('grossMargin', 45, 55)).toBe(false);
    expect(tooClose('marketCap', 995e6, 1.11e9)).toBe(true);
    expect(tooClose('marketCap', 300e6, 1.11e9)).toBe(false);
    expect(tooClose('netCash', 1, -1)).toBe(false);
  });

  it('never compares a missing number, and leads with Strong against Weak', () => {
    const none = compareReports(withMetric(demoReport, 'revenueGrowth', null, 'ok'), demoTide);
    expect(none.missing.map((r) => r.key)).toEqual(['revenueGrowth']);
    expect(none.tally.a + none.tally.b + none.tally.even).toBe(9);
    const wide = compareReports(demoReport, withMetric(demoTide, 'insiderOwnership', 2, 'bad'));
    expect(wide.apart[0]!.key).toBe('insiderOwnership');
  });

  it('says what a difference means in money and years', () => {
    expect(whatItMeans('revenueGrowth', 'A', 31.4, 'B', 18.2)).toBe('At this pace, A’s sales double in about 2.5 years, B’s in about 4 years.');
    expect(whatItMeans('revenueGrowth', 'A', 12, 'B', 2.5)).toBe('B’s sales are barely growing. At its pace, A’s double in about 6 years.');
    expect(whatItMeans('revenueGrowth', 'A', 12, 'B', -4)).toBe('B’s sales have been shrinking, while A’s grew.');
    expect(whatItMeans('freeCashFlow', 'A', 5e6, 'B', -4e6)).toMatch(/^B spends more cash than it brings in/);
    expect(whatItMeans('netCash', 'A', 61e6, 'B', -42e6)).toBe('A could pay off all its debt today. B owes $42M more than it has.');
    expect(whatItMeans('netCash', 'A', -5e6, 'B', -42e6)).toMatch(/^Both owe more than they have/);
    expect(whatItMeans('shareCount', 'A', -4.1, 'B', 9.9)).toBe('B adds about 9.9% new shares a year, which shrinks your slice. A is buying shares back, so your slice grows.');
    expect(whatItMeans('marketCap', 'A', 300e6, 'B', 2e9)).toBe('Smaller has more room: 100× from here would make A worth $30B, and B $200B.');
    expect(whatItMeans('peRatio', 'A', 15, 'B', 46.3)).toBe('You pay about $15 for each $1 of profit A makes a year, $46 for B’s.');
  });

  it('writes a plain headline', () => {
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 3, b: 1, even: 6 })).toBe('A looks stronger on 3 of 10 numbers, B on 1 — 6 even.');
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 1, b: 4, even: 0 })).toBe('B looks stronger on 4 of 5 numbers, A on 1.');
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 2, b: 2, even: 1 })).toBe('Neck and neck: each looks stronger on 2 of 5 numbers.');
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 0, b: 0, even: 10 })).toBe('No clear winner: even on all 10 numbers.');
    expect(headline({ ticker: 'A' }, { ticker: 'B' }, { a: 0, b: 0, even: 0 })).toMatch(/Not enough/);
  });
});
