import { describe, expect, it } from 'vitest';
import { defaultInputs, engineVerdict, growthNeeded, progressTo100, runEngines, times, yearsToTarget } from './twinEngines.ts';

const nwnd = { twinEngines: { earningsGrowthPct: 30, multipleNow: 26.7, multipleFair: 35, explain: '' } };

describe('two engines', () => {
  it('starts from the research estimate', () => {
    expect(defaultInputs(nwnd)).toEqual({ growthPct: 30, years: 15, multipleNow: 26.7, multipleEnd: 35 });
  });

  it('falls back sensibly when the research has gaps', () => {
    const i = defaultInputs({ twinEngines: { earningsGrowthPct: null, multipleNow: null, multipleFair: null, explain: '' } });
    expect(i).toEqual({ growthPct: 15, years: 15, multipleNow: null, multipleEnd: 20 });
    expect(runEngines(i).valuation).toBe(1);
    expect(engineVerdict(i).cautions.some((c) => c.includes('only engine 1'))).toBe(true);
  });

  it('multiplies the two engines', () => {
    const r = runEngines({ growthPct: 30, years: 15, multipleNow: 26.7, multipleEnd: 35 });
    expect(r.business).toBeCloseTo(51.19, 1);
    expect(r.valuation).toBeCloseTo(1.311, 2);
    expect(r.total).toBeCloseTo(67.1, 0);
  });

  it('says what it would take to reach 100×', () => {
    const i = defaultInputs(nwnd);
    expect(growthNeeded(i)).toBeCloseTo(33.5, 0);
    expect(yearsToTarget(i)).toBeCloseTo(16.5, 0);
    const v = engineVerdict(i);
    expect(v.tone).toBe('ok');
    expect(v.detail).toContain('about 34% a year');
    expect(v.detail).toContain('about 17 years');
    expect(v.cautions[0]).toContain('rare');
  });

  it('celebrates a 100-bagger but stays honest', () => {
    const v = engineVerdict({ growthPct: 25, years: 20, multipleNow: 15, multipleEnd: 30 });
    expect(v.tone).toBe('good');
    expect(v.headline).toContain('about 18 years');
    expect(v.cautions).toEqual([]);
  });

  it('warns when the valuation shrinks or growth is zero', () => {
    const v = engineVerdict({ growthPct: 0, years: 10, multipleNow: 40, multipleEnd: 20 });
    expect(v.tone).toBe('bad');
    expect(v.headline).toContain('lose money');
    expect(yearsToTarget({ growthPct: 0, years: 10, multipleNow: 40, multipleEnd: 20 })).toBeNull();
    expect(v.cautions.some((c) => c.includes('reverse'))).toBe(true);
  });

  it('formats multiples and progress', () => {
    expect(times(1.311)).toBe('×1.3');
    expect(times(51.19)).toBe('×51');
    expect(times(2345)).toBe('×2,345');
    expect(progressTo100(1)).toBe(0);
    expect(progressTo100(10)).toBeCloseTo(0.5, 6);
    expect(progressTo100(500)).toBe(1);
  });
});
