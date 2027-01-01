import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INPUTS, adjustMix, hasDefaultScenarios, hasOldDefaults, indexScore, isOrdered, mixTotal, mixWords, portfolioMultiple, runSimulation,
  simulatePath, typedAmount, verdict, withoutHundredBaggers, type Mix, type SimInputs,
} from './simulation.ts';

describe('simulation', () => {
  it('one 100-bagger alone makes the portfolio 10x', () => {
    expect(portfolioMultiple({ zero: 9, flat: 0, x5: 0, x20: 0, x100: 1 }, 20)).toBeCloseTo(10);
  });

  it('starts at 1x', () => {
    expect(portfolioMultiple({ zero: 2, flat: 3, x5: 3, x20: 2, x100: 0 }, 0)).toBeCloseTo(1);
  });

  it('keeps 10 stocks when adjusting', () => {
    const m = adjustMix(DEFAULT_INPUTS.scenarios[0]!.mix, 'x100', 1);
    expect(mixTotal(m)).toBe(10);
    expect(adjustMix({ zero: 10, flat: 0, x5: 0, x20: 0, x100: 0 }, 'x5', 1).x5).toBe(0);
  });

  it('with no contributions, value equals start × multiple', () => {
    const { results } = runSimulation({ ...DEFAULT_INPUTS, monthly: 0 });
    const best = results.find((r) => r.scenario.id === 'best')!;
    expect(best.at20).toBeCloseTo(DEFAULT_INPUTS.start * portfolioMultiple(best.scenario.mix, 20), 0);
  });

  it('orders worst < mediocre < best', () => {
    const [w, m, b] = runSimulation(DEFAULT_INPUTS).results;
    expect(w!.at20).toBeLessThan(m!.at20);
    expect(m!.at20).toBeLessThan(b!.at20);
  });
});

describe('scenario order', () => {
  it('blocks mediocre from beating best', async () => {
    const { tryUpdateScenario, adjustMix } = await import('./simulation.ts');
    let s = DEFAULT_INPUTS.scenarios;
    let mediocre = s[1]!;
    for (let i = 0; i < 3; i++) mediocre = { ...mediocre, mix: adjustMix(mediocre.mix, 'x100', 1) };
    expect(tryUpdateScenario(s, mediocre).ok).toBe(false);
  });
  it('re-sorts saved inputs that are out of order', async () => {
    const { sortScenarios, isOrdered } = await import('./simulation.ts');
    const bad = { ...DEFAULT_INPUTS, scenarios: [DEFAULT_INPUTS.scenarios[2]!, DEFAULT_INPUTS.scenarios[1]!, DEFAULT_INPUTS.scenarios[0]!].map((sc, i) => ({ ...sc, id: (['worst', 'mediocre', 'best'] as const)[i]! })) };
    expect(isOrdered(bad.scenarios)).toBe(false);
    expect(isOrdered(sortScenarios(bad).scenarios)).toBe(true);
  });
});

describe('honest examples', () => {
  const amounts: [number, number][] = [[10_000, 500], [10_000, 0], [0, 200], [5_000, 200], [1_000, 5_000]];

  it('shows a loss, a shrug and a win at 20 years, whatever you put in', () => {
    for (const [start, monthly] of amounts) {
      const { results, benchmark } = runSimulation({ ...DEFAULT_INPUTS, start, monthly });
      const kinds = results.map((r) => verdict(r.at20, benchmark.contributed[20]!, benchmark.values[20]!)!.kind);
      expect(kinds).toEqual(['loss', 'behind', 'ahead']);
    }
  });

  it('keeps 10 stocks, in order', () => {
    for (const s of DEFAULT_INPUTS.scenarios) expect(mixTotal(s.mix)).toBe(10);
    expect(isOrdered(DEFAULT_INPUTS.scenarios)).toBe(true);
  });

  it('monthly money can never turn a losing mix into a winner', () => {
    const losing: Mix = { zero: 6, flat: 3, x5: 1, x20: 0, x100: 0 };
    const p = simulatePath((t) => portfolioMultiple(losing, t), 0, 500);
    p.values.slice(1).forEach((v, i) => expect(v).toBeLessThanOrEqual(p.contributed[i + 1]!));
  });

  it('the index path matches month-by-month compounding', () => {
    let v = 10_000;
    for (let m = 0; m < 240; m++) v = v * Math.pow(1.08, 1 / 12) + 500;
    expect(runSimulation(DEFAULT_INPUTS).benchmark.values[20]!).toBeCloseTo(v, 2);
  });
});

describe('verdicts', () => {
  it('says plainly what happened', () => {
    expect(verdict(900, 1_000, 2_000)!.text).toBe('You’d lose $100 of the money you put in. An index fund would have left you $1,100 better off.');
    expect(verdict(1_005, 1_000, 2_000)!.kind).toBe('even');
    expect(verdict(1_500, 1_000, 2_000)!.text).toBe('You’d make $500, but an index fund would have left you $500 better off.');
    expect(verdict(1_990, 1_000, 2_000)!.kind).toBe('level');
    expect(verdict(3_000, 1_000, 2_000)!.text).toBe('You’d end up $1,000 ahead of an index fund.');
  });
  it('says the same in a few words, for the row next to the value', () => {
    const short = (v: number) => verdict(v, 1_000, 2_000)!.short;
    expect(short(900)).toBe('$100 less than you put in');
    expect(short(1_005)).toBe('About what you put in');
    expect(short(1_500)).toBe('$500 behind the index fund');
    expect(short(1_990)).toBe('Level with the index fund');
    expect(short(3_000)).toBe('$1,000 ahead of the index fund');
  });
  it('reads the amount as typed: empty is 0, never negative or endless', () => {
    expect(['', '0500', '7000', '-5', '1e99', 'abc', '12.6'].map(typedAmount)).toEqual([0, 500, 7000, 0, 1e9, 0, 13]);
  });
  it('doesn’t credit the index when it did worse, or judge no money at all', () => {
    expect(verdict(900, 1_000, 850)!.text).toBe('You’d lose $100 of the money you put in.');
    expect(verdict(0, 0, 0)).toBeNull();
  });
  it('counts how often the index fund wins', () => {
    const v = [900, 1_500, 3_000];
    const count = (index: number) => indexScore(v.map((x) => verdict(x, 1_000, index)), index, v);
    expect(count(2_000)).toMatch(/in 2 of these 3 cases/);
    expect(count(5_000)).toMatch(/in all 3 cases/);
    expect(count(800)).toMatch(/too hopeful/);
    expect(indexScore([null], 0, [0])).toBeNull();
  });
  it('describes a mix and what it is without its 100-bagger', () => {
    expect(mixWords({ zero: 6, flat: 3, x5: 1, x20: 0, x100: 0 }).replace(/\u00a0/g, ' ')).toBe('6 wiped out · 3 went nowhere · 1 at 5×');
    expect(withoutHundredBaggers({ zero: 1, flat: 2, x5: 3, x20: 3, x100: 1 })).toEqual({ zero: 1, flat: 3, x5: 3, x20: 3, x100: 0 });
    expect(withoutHundredBaggers(DEFAULT_INPUTS.scenarios[0]!.mix)).toBeNull();
  });
});

describe('scenarios saved before the change', () => {
  const old: SimInputs['scenarios'] = [
    { id: 'worst', name: 'Worst case', mix: { zero: 4, flat: 4, x5: 2, x20: 0, x100: 0 } },
    { id: 'mediocre', name: 'Mediocre case', mix: { zero: 2, flat: 3, x5: 3, x20: 2, x100: 0 } },
    { id: 'best', name: 'Best case', mix: { zero: 1, flat: 2, x5: 3, x20: 3, x100: 1 } },
  ];
  it('offers the new examples only for untouched old ones', () => {
    expect(hasOldDefaults(old)).toBe(true);
    expect(hasOldDefaults(old.map((s) => (s.id === 'worst' ? { ...s, mix: adjustMix(s.mix, 'zero', 1) } : s)))).toBe(false);
    expect(hasOldDefaults(DEFAULT_INPUTS.scenarios)).toBe(false);
    expect(hasDefaultScenarios(DEFAULT_INPUTS.scenarios)).toBe(true);
  });
});
