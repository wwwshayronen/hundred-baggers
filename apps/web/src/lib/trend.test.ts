import { describe, expect, it } from 'vitest';
import type { MetricKey } from '@hb/shared';
import { describeTrend, periodLabel } from './trend.ts';

const metric = (key: MetricKey, values: number[], labels?: string[]) => ({
  key,
  series: values.map((value, i) => ({ label: labels?.[i] ?? String(2018 + i), value })),
});

describe('describeTrend', () => {
  it('says nothing without a history or for numbers that have no trend story', () => {
    expect(describeTrend(metric('roic', [12]))).toBeNull();
    expect(describeTrend({ key: 'roic' })).toBeNull();
    expect(describeTrend(metric('marketCap', [1e8, 2e8, 3e8]))).toBeNull();
  });

  it('steady growth: every year, with the yearly pace', () => {
    const t = describeTrend(metric('revenueGrowth', [21e6, 27e6, 36e6, 49e6, 66e6, 88e6, 113e6, 142e6]))!;
    expect(t).toMatchObject({ direction: 'up', shape: 'steady', tone: 'good', short: 'Up every year', span: '2018–2025' });
    expect(t.sentence).toBe('Sales rose every year, from $21M in 2018 to $142M in 2025 — about 31% a year.');
  });

  it('counts the years that went the other way', () => {
    const t = describeTrend(metric('grossMargin', [29.6, 31.2, 37.7, 38.9, 36.8]))!;
    expect(t).toMatchObject({ shape: 'mostly', tone: 'good', short: 'Up 3 of 4 years' });
    expect(t.sentence).toContain('(1 year the other way)');
  });

  it('more shares is bad news; fewer is good; barely changed is good too', () => {
    expect(describeTrend(metric('shareCount', [38, 39, 40, 41.5]))!.tone).toBe('bad');
    const down = describeTrend(metric('shareCount', [11.6, 10.5, 8.6, 7.9]))!;
    expect(down).toMatchObject({ direction: 'down', tone: 'good', short: 'Down every year' });
    expect(down.sentence).toContain('down about');
    expect(describeTrend(metric('shareCount', [11.87, 11.84]))).toMatchObject({ direction: 'flat', tone: 'good', short: 'Holding steady' });
  });

  it('money that crosses zero once "turned positive"', () => {
    const t = describeTrend(metric('freeCashFlow', [-6e6, -4e6, -1e6, 3e6, 7e6, 24e6]))!;
    expect(t).toMatchObject({ shape: 'turned', tone: 'good', short: 'Turned positive in 2021' });
    expect(t.sentence).toBe('Free cash flow was −$6.0M in 2018, turned positive in 2021 and reached $24M in 2023.');
    const late = describeTrend(metric('netCash', [5e6, 2e6, -3e6]))!;
    expect(late).toMatchObject({ direction: 'down', tone: 'bad', short: 'Turned negative in 2020' });
    expect(late.sentence).toBe('Cash minus debt was $5.0M in 2018 and turned negative in 2020: −$3.0M.');
  });

  it('crossing zero more than once is judged like any other history, not as "turned"', () => {
    const t = describeTrend(metric('freeCashFlow', [-2.5e6, 4.5e6, 5.2e6, -2.9e6, 6.8e6]))!;
    expect(t.shape).not.toBe('turned');
    expect(t.short).toBe('Up 3 of 4 years');
  });

  it('bumpy histories stay neutral and give the range', () => {
    const t = describeTrend(metric('roic', [19.2, 46.8, 35.7, 22.7, 25.6]))!;
    expect(t).toMatchObject({ shape: 'bumpy', tone: 'neutral', short: 'Bumpy — up overall' });
    expect(t.sentence).toContain('between 19.2% and 46.8%');
  });

  it('small moves count as flat (points for %, share of size for money)', () => {
    expect(describeTrend(metric('grossMargin', [26.1, 29.1, 29.1, 28.7, 27.5]))!.direction).toBe('flat');
    expect(describeTrend(metric('netCash', [-21.75e6, -20.8e6]))!.short).toBe('Holding steady');
  });

  it('a part-year last point still talks in years, but skips the yearly pace and spells out TTM', () => {
    const t = describeTrend(metric('revenueGrowth', [85e6, 104e6, 128e6, 144e6, 150e6, 175e6], ['2020', '2021', '2022', '2023', '2024', 'TTM Sep-25']))!;
    expect(t.short).toBe('Up every year');
    expect(t.sentence).toBe('Sales rose every year, from $85M in 2020 to $175M in the 12 months to Sep-25.');
    expect(t.span).toBe('2020–TTM Sep-25');
  });

  it('non-yearly histories avoid counting "years"', () => {
    const t = describeTrend(metric('grossMargin', [40, 44, 43, 48], ['Q1', 'Q2', 'Q3', 'Q4']))!;
    expect(t.short).toBe('Mostly up');
    expect(t.sentence).toBe('Gross margin mostly rose, from 40.0% in Q1 to 48.0% in Q4.');
  });
});

describe('periodLabel', () => {
  it('spells out trailing-twelve-month labels and leaves the rest', () => {
    expect(periodLabel('TTM Jun-26')).toBe('the 12 months to Jun-26');
    expect(periodLabel('TTM')).toBe('the latest 12 months');
    expect(periodLabel('FY2024')).toBe('FY2024');
  });
});
