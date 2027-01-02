import { describe, expect, it } from 'vitest';
import { demoReport, demoTide } from '../api/demoData.ts';
import { ADD_DRAFT_TTL, beforeLine, heldPromise, nextQuestion, openQuestions, preBuyChecks, preBuySummary, readAddDraft, readBefore, withBefore } from './preBuy.ts';
import { readSold, soldRecord } from './sellCheck.ts';
import { yourMoments } from './stockFile.ts';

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
    expect(checks[0]!.question).toContain('Northwind Labs');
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

  it('asks one at a time, in order, and stops when all are answered', () => {
    expect(nextQuestion({})).toBe('explain');
    expect(nextQuestion({ explain: 'unsure' })).toBe('risks');
    expect(nextQuestion({ risks: 'yes' })).toBe('explain');
    expect(nextQuestion({ explain: 'yes', risks: 'yes', hold: 'unsure' })).toBeNull();
  });

  it('summarises gently and never blocks', () => {
    expect(preBuySummary({}).tone).toBe('muted');
    expect(preBuySummary({ explain: 'yes' }).text).toMatch(/^2 to go/);
    expect(preBuySummary({ explain: 'yes', risks: 'yes', hold: 'yes' }).tone).toBe('good');
    // One doubt is never drowned out by two yeses.
    expect(preBuySummary({ explain: 'yes', risks: 'yes', hold: 'unsure' })).toMatchObject({ tone: 'ok', text: expect.stringMatching(/^Unsure about one\. You can still add it/) });
  });

  it('says what you answered, only what you answered', () => {
    expect(beforeLine(undefined)).toBeNull();
    expect(beforeLine({})).toBeNull();
    expect(beforeLine({ hold: 'yes' })).toBe('When you added it, you said you would keep it if the price halved.');
    expect(beforeLine({ explain: 'yes', risks: 'unsure', hold: 'unsure' }))
      .toBe('When you added it, you said you could explain what it does, hadn’t read why it could fail yet and weren’t sure you’d keep it if the price halved.');
    expect(heldPromise({ explain: 'yes' })).toBeNull();
    expect(heldPromise({ hold: 'yes' })).toMatch(/you’d keep it if the price halved/);
    expect(heldPromise({ hold: 'unsure' })).toMatch(/weren’t sure/);
  });

  it('reads saved answers defensively and saves nothing when there are none', () => {
    expect(readBefore({ explain: 'yes', risks: 'maybe', other: 'yes' })).toEqual({ explain: 'yes' });
    for (const bad of [null, undefined, 'yes', 3, {}, { hold: true }]) expect(withBefore(bad)).toEqual({});
  });

  it('keeps the answers in the file, also after a sale', () => {
    const holding = { addedAt: '2026-03-01T09:00:00Z', note: '', before: { explain: 'yes', hold: 'yes' } as const };
    const base = { id: 'x', ticker: 'X', status: 'added' as const };
    const owned = yourMoments({ report: base, holding }).find((m) => m.call === 'added')!;
    expect(owned.after).toBe('When you added it, you said you could explain what it does and would keep it if the price halved.');
    expect(owned.detail).toBe('No reason written down');
    const sold = readSold(JSON.parse(JSON.stringify(soldRecord('price-drop', holding))))!;
    expect(sold.before).toEqual(holding.before);
    expect(yourMoments({ report: { ...base, status: 'watchlist', sold } }).find((m) => m.call === 'added')!.after).toBe(owned.after);
    // A holding from before this was kept reads as it did.
    expect(yourMoments({ report: base, holding: { addedAt: holding.addedAt, note: 'Ferries' } })[0]!.after).toBeUndefined();
  });

  it('brings back what you had filled in, for a day', () => {
    const now = Date.parse('2026-12-30T10:00:00Z');
    const raw = JSON.stringify({ answers: { risks: 'yes', hold: 'x' }, note: 'Cheap', at: now - 1000 });
    expect(readAddDraft(raw, now)).toEqual({ answers: { risks: 'yes' }, note: 'Cheap' });
    for (const bad of [null, '', '{', 'null', '{"note":"x"}']) expect(readAddDraft(bad, now)).toEqual({ answers: {}, note: '' });
    expect(readAddDraft(raw, now + ADD_DRAFT_TTL)).toEqual({ answers: {}, note: '' });
  });
});
