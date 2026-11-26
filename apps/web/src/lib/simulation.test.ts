import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS, adjustMix, mixTotal, portfolioMultiple, runSimulation } from './simulation.ts';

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
    const bad = { ...DEFAULT_INPUTS, scenarios: [DEFAULT_INPUTS.scenarios[2]!, DEFAULT_INPUTS.scenarios[1]!, DEFAULT_INPUTS.scenarios[0]!].map((sc, i) => ({ ...sc, id: (['worst', 'mediocre', 'best'] as const)[i] })) };
    expect(isOrdered(bad.scenarios)).toBe(false);
    expect(isOrdered(sortScenarios(bad).scenarios)).toBe(true);
  });
});
