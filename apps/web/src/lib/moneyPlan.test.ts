import { describe, expect, it } from 'vitest';
import {
  addPlanNote, amountIssue, buyAmountCopy, makePlan, needMoneyNote, simFromPlan, simMatchesPlan, monthsPerStock, pacingLine, parseAmount, perStock, planProgress, readiness, readPlan, slotMath,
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

  describe('M2 — the plan where decisions happen', () => {
    const plan = makePlan({ ready: all('yes'), total: 5000, monthly: 200, rules: [] }, new Date('2026-12-08T10:00:00Z'));

    it('Add sheet invites you to make a plan when there is none', () => {
      const n = addPlanNote(null, { ticker: 'NWND', owned: 3 });
      expect(n.kind).toBe('none');
      expect(n.title).toBe('How much to put in?');
    });

    it('Add sheet says your amount, which stock of 10 this is, and what stays set aside', () => {
      const n = addPlanNote(plan, { ticker: 'NWND', owned: 3 });
      expect(n).toMatchObject({ kind: 'plan', tone: 'good', title: 'Your plan: about $500 in NWND' });
      expect(n.body).toContain('Stock 4 of 10');
      expect(n.body).toContain('$3,000 still set aside');
    });

    it('a swap moves the same amount from the old stock to the new one', () => {
      const n = addPlanNote(plan, { ticker: 'NWND', owned: 10, replacing: 'BKTI' });
      expect(n.title).toBe('Your plan: move about $500 from BKTI to NWND');
      expect(n.body).toContain('keeps your 10 about equal');
    });

    it('the 10th stock says the 10 is full', () => {
      expect(addPlanNote(plan, { ticker: 'NWND', owned: 9 }).body).toContain('your 10 is full');
    });

    it('"not yet" reminds you of the first safety step, never blocks', () => {
      const p = makePlan({ ready: { ...all('yes'), debt: 'no', stomach: 'no' }, total: 5000, monthly: 0, rules: [] });
      const n = addPlanNote(p, { ticker: 'NWND', owned: 0 });
      expect(n.tone).toBe('ok');
      expect(n.body).toContain('pay off expensive debt first');
      expect(n.body).toContain('only tracks NWND');
    });

    it('"start small" adds a gentle note', () => {
      const p = makePlan({ ready: { ...all('yes'), stomach: 'unsure' }, total: 5000, monthly: 0, rules: [] });
      expect(addPlanNote(p, { ticker: 'NWND', owned: 0 }).body).toContain('starting with less is fine');
    });

    it('How to buy uses your number, or the general rule without a plan', () => {
      expect(buyAmountCopy(null).title).toBe('Put in about a tenth');
      expect(buyAmountCopy(plan).title).toBe('Put in about $500 — your plan');
      expect(buyAmountCopy(plan).detail).toContain('$5,000');
    });

    it('Simulator starts from the plan and knows when it still matches', () => {
      const s = simFromPlan(plan);
      expect(s).toEqual({ start: 5000, monthly: 200 });
      expect(simMatchesPlan(s, plan)).toBe(true);
      expect(simMatchesPlan({ start: 5000, monthly: 300 }, plan)).toBe(false);
      expect(simMatchesPlan(s, null)).toBe(false);
    });

    it('"I need the money" puts your cushion answer next to the moment', () => {
      expect(needMoneyNote(null)).toBeNull();
      expect(needMoneyNote(plan)).toMatchObject({ tone: 'good' });
      expect(needMoneyNote(plan)!.text).toContain('Dec 8');
      const noCushion = makePlan({ ready: { ...all('yes'), cushion: 'no' }, total: 5000, monthly: 0, rules: [] });
      expect(needMoneyNote(noCushion)).toMatchObject({ tone: 'ok' });
      expect(needMoneyNote(noCushion)!.text).toContain('wasn’t in place yet');
      const soon = makePlan({ ready: { ...all('yes'), horizon: 'unsure' }, total: 5000, monthly: 0, rules: [] });
      expect(needMoneyNote(soon)!.text).toContain('within 10 years');
    });
  });
});
