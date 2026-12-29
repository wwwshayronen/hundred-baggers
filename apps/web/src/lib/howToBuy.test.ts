import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { Report } from '@hb/shared';
import { buyHeadsUp, buySteps, buySum, coinWarning, justAdded, listingFor, marketRate, sharePrice, spreadExample, spreadPrices } from './howToBuy.ts';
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

const dir = new URL('../../../../research/', import.meta.url);
const real: Report[] = readdirSync(dir).filter((f) => /^2.*\.json$/.test(f)).sort()
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')).picks ?? []).map((p: { pick: Report }) => p.pick);
const co = (ticker: string) => real.find((r) => r.ticker === ticker)!;

describe('buying what the research really found', () => {
  it('knows the market of every company so far, however its exchange is written', () => {
    expect(real.length).toBeGreaterThanOrEqual(30);
    expect(real.filter((r) => listingFor(r.exchange).kind === 'unknown').map((r) => `${r.ticker} ${r.exchange}`)).toEqual([]);
    expect(listingFor('London AIM')).toMatchObject({ kind: 'foreign', place: 'London', currency: 'British pounds' });
    expect(listingFor('Oslo Børs')).toMatchObject({ kind: 'foreign', country: 'Norway', currency: 'Norwegian kroner' });
    expect(listingFor('Euronext Growth Oslo').country).toBe('Norway');
    expect(listingFor('Nasdaq First North Stockholm').country).toBe('Sweden');
    expect(listingFor('Toronto Stock Exchange').country).toBe('Canada');
  });

  // Read by hand from each drop: what one share cost, and the day of that price.
  it.each([
    ['CRAWA', '$82.43', 'Feb 5, 2026'], ['ITRN', '$50.31', 'Oct 23, 2026'], ['OTCM', '$50.36', 'Nov 27, 2026'], ['KRT', '$33', 'Nov 2026'],
    ['PDEX', '$59.40', 'Oct 20, 2026'], ['PAYS', '$11.44', 'Dec 1, 2026'], ['RCMT', '$32.23', 'Dec 2, 2026'], ['LWAY', '$19.28', 'Dec 4, 2026'],
    ['BKTI', '$59.55', 'Dec 4, 2026'], ['ELA', '$10.89', 'Dec 4, 2026'], ['IRMD', '$86.58', 'Nov 11, 2026'], ['TRAK', '$5.89', 'Dec 8, 2026'],
    ['LGCY', '$8.66', 'Dec 9, 2026'], ['KITS', 'C$19.81', 'Dec 11, 2026'], ['CLMB', '$42.61', 'Dec 11, 2026'], ['MUM', '€35.80', 'Dec 14, 2026'],
    ['SMID', '$28.53', 'Dec 15, 2026'], ['CER', '730p (£7.30)', 'Dec 16, 2026'], ['W7L', '150p (£1.50)', 'Dec 17, 2026'], ['JDG', '3,270p (£32.70)', 'Dec 18, 2026'],
    ['TAM', '638p (£6.38)', 'Dec 18, 2026'], ['VIC', '84p (£0.84)', 'Dec 2026'], ['TFW', '254p (£2.54)', 'Dec 21, 2026'], ['MAB1', '376.5p (£3.77)', 'Dec 22, 2026'],
    ['TXT', '42.30 zł', 'Dec 23, 2026'], ['IXX', '€31.60', 'Dec 23, 2026'], ['KEYS', '762p (£7.62)', 'Dec 24, 2026'], ['NGVC', '$28.65', 'Dec 24, 2026'],
    ['MEDI', 'NOK 350', 'Dec 23, 2026'], ['FNX', '185p (£1.85)', 'Dec 24, 2026'],
  ])('%s: one share was %s on %s', (ticker, text, when) => {
    expect(sharePrice(co(ticker))).toMatchObject({ text, when });
  });

  it('has a rate for every company priced in other money, close to the real one', () => {
    const range: Record<string, [number, number]> = { '£': [1.2, 1.4], '€': [1, 1.25], C$: [0.65, 0.8], NOK: [0.08, 0.12], zł: [0.22, 0.3] };
    for (const r of real) {
      const l = listingFor(r.exchange);
      if (l.kind !== 'foreign') continue;
      const [lo, hi] = range[l.money!.symbol]!;
      expect(marketRate(r), r.ticker).toBeGreaterThan(lo);
      expect(marketRate(r), r.ticker).toBeLessThan(hi);
    }
  });

  it('turns a plan into money and shares', () => {
    // $500 ÷ 1.276 = £392 → 211 shares at £1.85, said as rounded as it is.
    expect(buySum(co('FNX'), { total: 5000 })).toMatchObject({ priceUsd: '$2.36', plan: { usd: '$500', local: '£390', shares: 210 } });
    expect(buySum(co('PDEX'), { total: 5000 })).toMatchObject({ priceUsd: null, plan: { usd: '$500', local: null, shares: 8 } });
    // $20 a stock doesn't buy one share at $59.40.
    expect(buySum(co('PDEX'), { total: 200 })!.plan!.shares).toBe(0);
    expect(buySum(co('FNX'), null)).toMatchObject({ plan: null, priceUsd: '$2.36' });
  });

  it('says nothing about a price the research doesn’t state', () => {
    const none = { ...co('FNX'), sections: [], checklist: [{ key: 'smallCap', label: '', status: 'pass', note: 'About £181M (~$231M), or $1.276 per £.' }] } as unknown as Report;
    expect(sharePrice(none)).toBeNull();
    expect(buySum(none, { total: 5000 })).toBeNull();
    expect(sharePrice({ ...co('FNX'), exchange: 'DEMO' })).toBeNull();
  });

  it('warns about pence, and only where prices are in pence', () => {
    expect(coinWarning(co('JDG'))).toContain('3,270p means £32.70');
    expect(coinWarning(co('MUM'))).toBeNull();
    expect(coinWarning(co('NGVC'))).toBeNull();
    expect(spreadPrices('London AIM')).toEqual({ bid: '980p', ask: '1,020p', middle: '1,000p', per1000: '£1,000', cost: '£20' });
    expect(spreadPrices('NASDAQ')).toMatchObject({ bid: '$9.80', ask: '$10.20', middle: '$10' });
  });

  it('gives a heads-up before the decision only when buying takes more than any broker app', () => {
    expect(buyHeadsUp('London AIM')).toEqual({ title: 'Trades in London, in pounds', body: 'Your broker needs that market · priced in pence' });
    expect(buyHeadsUp('TSX')!.title).toBe('Trades in Canada, in Canadian dollars');
    expect(buyHeadsUp('XETRA')!.title).toBe('Trades in Germany, in euros');
    expect(buyHeadsUp('OTCQX')!.title).toBe('Not every broker sells it');
    expect(buyHeadsUp('NASDAQ')).toBeNull();
    expect(buyHeadsUp('DEMO')).toBeNull();
  });
});

describe('the steps after adding', () => {
  it('stay beside your call for two weeks', () => {
    const now = Date.parse('2026-12-29T20:00:00Z');
    expect(justAdded('2026-12-29T19:00:00Z', now)).toBe(true);
    expect(justAdded('2026-12-10T19:00:00Z', now)).toBe(false);
    expect(justAdded(undefined, now)).toBe(false);
  });
});
