import { describe, expect, it } from 'vitest';
import { demoReport, demoTide } from '../api/demoData.ts';
import { openQuestions, preBuyChecks, preBuySummary } from './preBuy.ts';

describe('preBuy', () => {
  it('lists checks the research could not tick, failures first', () => {
    expect(openQuestions(demoReport)).toEqual([
      'Reasonable price: 27× free cash flow is fair, not a bargain',
      'Hard to copy: High switching costs, but a big vendor could target small fleets',
    ]);
    expect(openQuestions(demoTide)[0]).toMatch(/^Founders run it and own a lot: Founder retired/);
    expect(openQuestions({ checklist: [] })).toEqual([]);
  });

  it('builds three questions from the research', () => {
    const checks = preBuyChecks(demoReport);
    expect(checks.map((c) => c.id)).toEqual(['explain', 'risks', 'hold']);
    expect(checks[0]!.title).toContain('Northwind Labs');
    const risks = checks[1]!.points;
    expect(risks[0]!.label).toBe('Why it could fail');
    expect(risks[0]!.items).toHaveLength(3);
    expect(risks[1]!.label).toBe('Still unproven');
    expect(checks[2]!.points[0]!.items[0]).toBe('Customers leaving rises above 10% a year');
  });

  it('copes with thin research', () => {
    const checks = preBuyChecks({ name: 'X Co', checklist: [], bear: [], killSwitches: [] });
    expect(checks).toHaveLength(3);
    expect(checks.every((c) => c.points.length === 0)).toBe(true);
  });

  it('summarises gently and never blocks', () => {
    expect(preBuySummary(0, 3).tone).toBe('muted');
    expect(preBuySummary(1, 3).text).toMatch(/^2 to go/);
    expect(preBuySummary(3, 3).tone).toBe('good');
  });
});
