import { describe, expect, it } from 'vitest';
import type { MetricKey } from '@hb/shared';
import { gradeMetric } from '@hb/shared/grading';
import { BENCHMARKS, offScale, scalePos, scaleZones } from './benchmark.ts';

describe('benchmarks', () => {
  it('every scale boundary matches the grade the app actually gives', () => {
    for (const [key, b] of Object.entries(BENCHMARKS) as [MetricKey, (typeof BENCHMARKS)[MetricKey]][]) {
      const s = b.scale;
      if (!s) continue;
      const nudge = (x: number) => x * 1e-6 + 1e-6;
      // Just on the Strong side of the Strong line, and just past it on the other side.
      const goodSide = s.better === 'up' ? s.goodAt + nudge(s.goodAt) : s.goodAt - nudge(s.goodAt);
      const okSide = s.better === 'up' ? s.goodAt - nudge(s.goodAt) : s.goodAt + nudge(s.goodAt);
      const badSide = s.better === 'up' ? s.okAt - nudge(s.okAt) : s.okAt + nudge(s.okAt);
      expect(gradeMetric(key, goodSide), `${key} strong`).toBe('good');
      expect(gradeMetric(key, okSide), `${key} okay`).toBe('ok');
      expect(gradeMetric(key, badSide), `${key} weak`).toBe('bad');
    }
  });

  it('lists Strong, Okay, Weak in that order for every number', () => {
    for (const b of Object.values(BENCHMARKS)) expect(b.bands.map((x) => x.grade)).toEqual(['good', 'ok', 'bad']);
  });

  it('places values on the ruler and pins outliers to the ends', () => {
    const s = BENCHMARKS.roic.scale!;
    expect(scalePos(s, 15)).toBeCloseTo(0.5);
    expect(scalePos(s, -5)).toBe(0);
    expect(scalePos(s, 99)).toBe(1);
    expect(offScale(s, 99)).toBe('high');
    expect(offScale(s, 10)).toBeNull();
  });

  it('uses a log ruler for company size so small caps are not squashed together', () => {
    const s = BENCHMARKS.marketCap.scale!;
    expect(scalePos(s, 500e6)).toBeGreaterThan(0.3);
    expect(scalePos(s, 5e9)).toBeCloseTo(2 / 3);
  });

  it('colors zones from weak to strong, flipped when lower is better', () => {
    expect(scaleZones(BENCHMARKS.grossMargin.scale!).map((z) => z.grade)).toEqual(['bad', 'ok', 'good']);
    const pe = scaleZones(BENCHMARKS.peRatio.scale!);
    expect(pe.map((z) => z.grade)).toEqual(['good', 'ok', 'bad']);
    expect(pe[0]!.to).toBeCloseTo(1 / 3);
    expect(pe[2]!.to).toBe(1);
  });
});
