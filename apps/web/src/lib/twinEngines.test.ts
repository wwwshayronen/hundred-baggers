import { readFileSync, readdirSync } from 'node:fs';
import type { Report } from '@hb/shared';
import { describe, expect, it } from 'vitest';
import { countsOtherYears, defaultInputs, engineField, engineSum, engineVerdict, growthNeeded, progressTo100, runEngines, times, yearsToTarget } from './twinEngines.ts';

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

describe('what the estimate adds up to', () => {
  const engines = (earningsGrowthPct: number | null, multipleNow: number | null, multipleFair: number | null) => ({ twinEngines: { earningsGrowthPct, multipleNow, multipleFair, explain: '' } });

  it('says how far it gets and what 100× would take', () => {
    const s = engineSum(engines(15, 19, 20))!;
    expect(s.outcome).toBe('reaches about 9× today’s price, not 100×');
    expect(s.need).toBe('Getting there would take profits growing 36% a year, not 15%.');
    expect(s.caution).toBeNull();
  });

  it('is the total the dials open on', () => {
    expect(engineSum(nwnd)!.total).toBe(runEngines(defaultInputs(nwnd)).total);
    expect(engineSum(nwnd)!.short).toBe('about 67× today’s price in 15 years, not 100×');
    expect(engineSum(engines(0, 40, 20))!.short).toBe('below today’s price in 15 years');
    expect(engineSum(nwnd)!.caution).toBe('Even 30% a year for that long is rare.');
  });

  it('never makes up an estimate the research does not have', () => {
    expect(engineSum(engines(null, 20, 25))).toBeNull();
    expect(engineSum(engines(12, null, null))!.caution).toMatch(/growing profits only/);
  });

  it('is honest at both ends', () => {
    expect(engineSum(engines(0, 40, 20))!.outcome).toBe('ends up below today’s price');
    const win = engineSum(engines(40, 15, 30))!;
    expect(win.reaches).toBe(true);
    expect(win.outcome).not.toContain('not 100×');
    expect(win.need).toContain('after about 12 years');
  });

  it('keeps the asked-for growth above the estimate whenever it falls short', () => {
    // 99× at 30%: rounding must never read "30% a year, not 30%".
    const s = engineSum(engines(35, 20, 21.9))!;
    expect(s.reaches).toBe(false);
    const [need, est] = [...s.need.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
    expect(need!).toBeGreaterThan(est!);
  });

  it('puts one company next to the rest', () => {
    const few = [engines(10, 15, 20), engines(15, 19, 20), engines(25, 31, 20)];
    expect(engineField(few)).toBeNull();
    expect(engineField([...few, engines(10, 24, 20)])).toBe('None of the 4 companies Claude has researched adds up to 100×. The furthest gets to about 18×.');
    expect(engineField([...few, engines(40, 15, 30)])).toMatch(/^1 of the 4 .* adds up to 100× on its own estimate/);
  });

  it('reads every real estimate, and notices when its text counts other years', () => {
    const drops = new URL('../../../../research/', import.meta.url);
    const all = readdirSync(drops).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: Pick<Report, 'twinEngines'> }[]).map(({ pick }) => pick));
    expect(all.length).toBeGreaterThan(20);
    for (const p of all) {
      const s = engineSum(p);
      if (p.twinEngines.earningsGrowthPct !== null) expect(s!.total).toBeGreaterThan(0);
      if (s && !s.reaches) expect(s.need).toMatch(/^Getting there would take profits growing \d+% a year, not \d+%\.$/);
    }
    expect(countsOtherYears('about 9× in 15 years')).toBe(false);
    expect(countsOtherYears('for 12 years it becomes 7×')).toBe(true);
    expect(countsOtherYears('25% a year for two decades')).toBe(true);
    expect(countsOtherYears('would need to grow faster')).toBe(false);
  });
});
