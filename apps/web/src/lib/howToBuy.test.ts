import { describe, expect, it } from 'vitest';
import { buySteps, listingFor, spreadExample } from './howToBuy.ts';
import { findTerm } from './learn.ts';

describe('how to buy a stock', () => {
  it('recognises main US exchanges as easy to buy', () => {
    for (const ex of ['NASDAQ', 'nyse', 'NYSE American', 'Nasdaq GS']) {
      const l = listingFor(ex);
      expect(l.kind).toBe('us');
      expect(l.ease.tone).toBe('good');
    }
  });

  it('flags over-the-counter stocks and tells you to use a limit order', () => {
    for (const ex of ['OTC', 'OTCQX', 'OTCQB', 'OTC Pink']) {
      const l = listingFor(ex);
      expect(l.kind).toBe('otc');
      expect(l.ease.tone).toBe('ok');
      expect(l.note).toMatch(/limit order/);
    }
  });

  it('names the country and currency for foreign listings', () => {
    expect(listingFor('TSXV')).toMatchObject({ kind: 'foreign', country: 'Canada', currency: 'Canadian dollars' });
    expect(listingFor('AIM')).toMatchObject({ kind: 'foreign', country: 'the UK' });
    expect(listingFor('TASE').note).toMatch(/Israeli shekels/);
  });

  it('falls back gently for unknown or demo exchanges', () => {
    expect(listingFor('DEMO')).toMatchObject({ kind: 'unknown', where: 'its home stock exchange' });
    expect(listingFor('Mars Exchange').where).toBe('the Mars Exchange');
  });

  it('fills the steps with the company and links to words that exist', () => {
    const steps = buySteps({ ticker: 'PDEX', name: 'Pro-Dex', exchange: 'NASDAQ' });
    expect(steps.map((s) => s.id)).toEqual(['find', 'amount', 'limit', 'after']);
    expect(steps[0]!.title).toContain('PDEX');
    expect(steps[0]!.detail).toContain('Pro-Dex');
    expect(steps[0]!.detail).toContain('NASDAQ');
    expect(buySteps({ ticker: 'X', name: 'X Co', exchange: 'DEMO' })[0]!.detail).not.toContain('market says');
    for (const s of steps) if (s.learn) expect(findTerm(s.learn.id), s.learn.id).toBeDefined();
    expect(findTerm('otc')).toBeDefined();
    expect(findTerm('spread')).toBeDefined();
  });

  it('works out the spread example', () => {
    expect(spreadExample(9.8, 10.2)).toEqual({ pct: 4, costPer1000: 20 });
    expect(spreadExample(0, 10)).toEqual({ pct: 0, costPer1000: 0 });
    expect(spreadExample(10, 9)).toEqual({ pct: 0, costPer1000: 0 });
  });
});
