import { describe, expect, it } from 'vitest';
import { findDrops, roadMultiple, roadOutcome, roadPath, yearsLabel } from './bumpyRoad.ts';

describe('bumpy road', () => {
  it('starts at the stake and ends at exactly 100×', () => {
    const path = roadPath(1000);
    expect(path).toHaveLength(81);
    expect(path[0]!.value).toBeCloseTo(1000, 6);
    expect(path[80]!.value).toBeCloseTo(100_000, 3);
    expect(roadMultiple(20)).toBeCloseTo(100, 6);
  });

  it('has four big drops, the worst around 60%, all recovered', () => {
    const drops = findDrops(roadPath(1000));
    expect(drops).toHaveLength(4);
    const worst = Math.max(...drops.map((d) => d.fallPct));
    expect(worst).toBeGreaterThan(55);
    expect(worst).toBeLessThan(65);
    for (const d of drops) {
      expect(d.recovered).toBeDefined();
      expect(d.bottom.t).toBeGreaterThan(d.peak.t);
      expect(d.recovered!.t).toBeGreaterThan(d.bottom.t);
    }
  });

  it('ignores small wobbles and reports a drop that never recovers', () => {
    const p = (t: number, value: number) => ({ t, value });
    expect(findDrops([p(0, 100), p(1, 90), p(2, 110)])).toHaveLength(0);
    const open = findDrops([p(0, 100), p(1, 50), p(2, 60)]);
    expect(open).toHaveLength(1);
    expect(open[0]!.recovered).toBeUndefined();
    expect(open[0]!.fallPct).toBeCloseTo(50);
  });

  it('shows what selling early or in a panic would have cost', () => {
    const path = roadPath(1000);
    const held = roadOutcome(path, 'held');
    expect(held.soldAt).toBeUndefined();
    expect(held.value).toBeCloseTo(100_000, 3);

    const panic = roadOutcome(path, 'panic');
    expect(panic.soldAt!.t).toBe(3);
    expect(panic.value).toBeLessThan(1500);

    const early = roadOutcome(path, 'early');
    expect(early.value).toBeGreaterThanOrEqual(2000);
    expect(early.soldAt!.t).toBeLessThan(2);
    expect(early.heldValue / early.value).toBeGreaterThan(40);
  });

  it('labels durations in plain words', () => {
    expect(yearsLabel(0.5)).toBe('6 months');
    expect(yearsLabel(1)).toBe('1 yr');
    expect(yearsLabel(1.25)).toBe('1¼ yrs');
    expect(yearsLabel(3)).toBe('3 yrs');
  });
});
