import { describe, expect, it } from 'vitest';
import type { Grade, Report, SectionId } from '@hb/shared';
import { biggestRisk, periodLabel, priceCaption, quickRead, quickReadHeadline } from './todayGlance.ts';

const report = (grades: Partial<Record<SectionId, Grade>>, bear: string[] = []): Report => ({
  sections: (Object.entries(grades) as [SectionId, Grade][]).map(([id, grade]) => ({ id, title: id, verdict: '', grade, metrics: [] })),
  bear,
} as unknown as Report);

describe('today glance', () => {
  it('lists the five questions in report order with plain labels', () => {
    const rows = quickRead(report({ owners: 'good', growth: 'good', price: 'ok', safety: 'good', profitability: 'bad' }));
    expect(rows.map((r) => r.id)).toEqual(['growth', 'profitability', 'safety', 'price', 'owners']);
    expect(rows[1]).toMatchObject({ label: 'Makes real money', gradeText: 'Weak' });
  });

  it('sums up honestly, naming weak spots before okay ones', () => {
    const g = (x: Partial<Record<SectionId, Grade>>) => quickReadHeadline(quickRead(report(x)));
    expect(g({ growth: 'good', profitability: 'good', safety: 'good', price: 'ok', owners: 'good' }))
      .toBe('Strong on 4 of 5 — only okay on fair price.');
    expect(g({ growth: 'good', profitability: 'bad', safety: 'ok', price: 'bad', owners: 'good' }))
      .toBe('Strong on 2 of 5 — weak spot: makes real money and fair price.');
    expect(g({ growth: 'good', profitability: 'good' })).toBe('Strong on all 2 questions. Still read why it could fail.');
    expect(g({})).toBe('');
  });

  it('labels the price line with its start and change', () => {
    expect(periodLabel('2021-01')).toBe('Jan 2021');
    expect(periodLabel('2019')).toBe('2019');
    expect(priceCaption([{ label: '2021-01', value: 10 }, { label: '2025-12', value: 17.1 }])?.text).toBe('Share price since Jan 2021: +71%');
    expect(priceCaption([{ label: '2022', value: 20 }, { label: '2025', value: 9 }])?.text).toBe('Share price since 2022: −55%');
    expect(priceCaption([{ label: '2022', value: 20 }])).toBeNull();
    expect(priceCaption([{ label: '2022', value: 0 }, { label: '2025', value: 9 }])).toBeNull();
  });

  it('picks the first non-empty risk', () => {
    expect(biggestRisk(report({}, ['  ', 'Cheap rival']))).toBe('Cheap rival');
    expect(biggestRisk(report({}))).toBeNull();
  });
});
