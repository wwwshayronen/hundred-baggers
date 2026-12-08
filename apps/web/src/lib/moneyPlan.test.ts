import { describe, expect, it } from 'vitest';
import {
  amountIssue, makePlan, monthsPerStock, pacingLine, parseAmount, perStock, planProgress, readiness, readPlan, slotMath,
} from './moneyPlan.ts';

const all = (a: 'yes' | 'no' | 'unsure') => ({ cushion: a, debt: a, horizon: a, stomach: a });

describe('moneyPlan', () => {
  it('waits for every answer before judging', () => {
    expect(readiness({ cushion: 'yes', debt: 'yes' }).level).toBe('unanswered');
  });

  it('is ready when every check is a yes', () => {
    expect(readiness(all('yes'))).toEqual({ level: 'ready', todo: [] });
  });

  it('only "start small" when the sole doubt is about stomaching drops', () => {
    const r = readiness({ ...all('yes'), stomach: 'unsure' });
    expect(r.level).toBe('start-small');
    expect(r.todo.map((c) => c.id)).toEqual(['stomach']);
  });

  it('"not yet" when the cushion, debt or time horizon is missing — unsure counts too', () => {
    expect(readiness({ ...all('yes'), debt: 'no' }).level).toBe('not-yet');
    const r = readiness({ ...all('yes'), cushion: 'unsure', stomach: 'no' });
    expect(r.level).toBe('not-yet');
    expect(r.todo.map((c) => c.id)).toEqual(['cushion', 'stomach']);
  });

  it('reads amounts the way people type them', () => {
    expect(parseAmount('5000')).toBe(5000);
    expect(parseAmount('$12,500')).toBe(12500);
    expect(parseAmount('12 500')).toBe(12500);
    expect(parseAmount('2.5k')).toBe(2500);
    expect(parseAmount('1M')).toBe(1_000_000);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('-50')).toBeNull();
  });

  it('flags empty and absurd totals', () => {
    expect(amountIssue(null)).toBe('empty');
    expect(amountIssue(0)).toBe('empty');
    expect(amountIssue(5000)).toBeNull();
    expect(amountIssue(20_000_000)).toBe('too-big');
  });

  it('splits into about a tenth each, rounded to friendly numbers', () => {
    expect(perStock(5000)).toBe(500);
    expect(perStock(1234)).toBe(120);
    expect(perStock(25_000)).toBe(2500);
    expect(perStock(12_345)).toBe(1250);
    expect(perStock(600)).toBe(60);
  });

  it('shows what one slot can lose and win', () => {
    expect(slotMath(5000)).toEqual({ each: 500, worstOne: 500, oneHundredBagger: 50_000, wholeIf100: 54_500 });
  });

  it('paces new stocks from the monthly top-up', () => {
    expect(monthsPerStock(5000, 0)).toBeNull();
    expect(monthsPerStock(5000, 200)).toBe(3);
    expect(monthsPerStock(5000, 1000)).toBe(1);
    expect(pacingLine(5000, 200)).toMatch(/\$200 a month.*every 3 months/);
    expect(pacingLine(5000, 0)).toMatch(/No need to fill all 10/);
  });

  it('counts how much of the plan is already in', () => {
    expect(planProgress(5000, 6)).toEqual({ owned: 6, open: 4, setAsideLeft: 2000 });
    expect(planProgress(5000, 12).open).toBe(0);
  });

  it('saves a clean plan and reads it back defensively', () => {
    const p = makePlan({ ready: all('yes'), total: 5000.4, monthly: -3, rules: ['no-borrow', 'explain'] }, new Date('2026-12-08T10:00:00Z'));
    expect(p).toMatchObject({ v: 1, total: 5000, monthly: 0, rules: ['explain', 'no-borrow'], savedAt: '2026-12-08T10:00:00.000Z' });
    expect(readPlan(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(readPlan({ ...p, ready: { cushion: 'maybe', debt: 'no', bogus: 'yes' }, rules: ['explain', 'x'] }))
      .toMatchObject({ ready: { debt: 'no' }, rules: ['explain'] });
    expect(readPlan(null)).toBeNull();
    expect(readPlan({ ...p, v: 2 })).toBeNull();
    expect(readPlan({ ...p, total: 0 })).toBeNull();
  });
});
