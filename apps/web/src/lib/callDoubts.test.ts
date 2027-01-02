import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { Report, SoldRecord } from '@hb/shared';
import { demoKora, demoQuil } from '../api/demoData.ts';
import { doubtsIn, judgeCards } from './callDoubts.ts';
import { CALL_REASONS } from './decisionNote.ts';
import { sinceCall, type PastCall } from './lookBack.ts';
import { SELL_REASONS } from './sellCheck.ts';

const NOW = new Date('2026-12-31T10:00:00.000Z');
const at = '2026-11-10T10:00:00.000Z';
const call = (over: Partial<PastCall> = {}): PastCall => ({ id: 'd5', ticker: 'QUIL', name: 'Quill Payments', kind: 'passed', at, fitScore: 5.6, ...over });
const sale = (reason: string, over: Partial<SoldRecord> = {}): SoldRecord => ({ at, addedAt: '2026-06-01T10:00:00.000Z', reason, ...over });
const cards = (c: PastCall, r: Report | null, slots = 4) => judgeCards(c, r, sinceCall(c, r), slots, NOW);
const textOf = (cs: ReturnType<typeof cards>) => cs.flatMap((c) => [c.title, ...c.lines, ...(c.points ?? []).flatMap((p) => [p.label, ...p.items])]).join(' ');

describe('why you passed', () => {
  it('places every one-tap reason', () => {
    expect(CALL_REASONS.pass.map(doubtsIn)).toEqual([['understand'], ['risk'], ['numbers'], ['story'], ['price']]);
  });

  it('reads your own words, and admits when it can’t place them', () => {
    expect(doubtsIn('It borrows too much to buy land — one bad year and the debt bites.')).toEqual(['debt']);
    expect(doubtsIn('Too much debt for a company that barely makes money.')).toEqual(['debt']);
    expect(doubtsIn('See if it raises prices again')).toEqual(['own']);
    expect(doubtsIn(undefined)).toEqual(['own']);
  });
});

describe('something to judge a call by', () => {
  it('answers a pass with the research’s weakest answer and what would prove you wrong', () => {
    const [c] = cards(call({ reason: 'The numbers aren’t strong enough.' }), demoQuil);
    const weak = demoQuil.sections.filter((s) => ['growth', 'profitability', 'safety'].includes(s.id)).map((s) => s.verdict);
    expect(weak.some((v) => c!.lines[0]!.includes(v))).toBe(true);
    expect(c!.points![0]).toMatchObject({ label: 'What would prove you wrong' });
    expect(c!.points![0]!.items).toHaveLength(2);
  });

  it('says so when the research saw no such problem', () => {
    const strong = { ...demoQuil, sections: demoQuil.sections.map((s) => ({ ...s, grade: 'good' as const })) };
    expect(cards(call({ reason: 'The numbers aren’t strong enough' }), strong)[0]!.lines[0]).toMatch(/all strong then/);
    expect(cards(call({ reason: 'Too much debt' }), strong)[0]!.lines[1]).toMatch(/no debt problem then/);
  });

  it('uses the watchlist’s own cards for a stock you’re waiting on', () => {
    const c = call({ id: 'd3', ticker: 'KORA', kind: 'watchlist', reason: 'Good business, but the price feels high. Wait for next results.' });
    expect(cards(c, demoKora).map((x) => x.kind)).toEqual(['price', 'results']);
  });

  it('brings back what you marked as broken before you sold, only while the list is the same', () => {
    const storyCheck = { at, keep: ['good', 'good', 'good'] as const, rethink: ['bad', 'good', 'good'] as const };
    const sold = (rethink: readonly ('good' | 'bad')[]) => call({ kind: 'sold', sold: sale('story-broke', { storyCheck: { at, keep: [...storyCheck.keep], rethink: [...rethink] } }) });
    expect(cards(sold(storyCheck.rethink), demoKora)[0]!.points).toEqual([{ label: 'What you marked as broken', items: ['A big grocery chain drops it'] }]);
    expect(cards(sold(['bad']), demoKora)[0]!.points![0]!.label).toBe('Signs it’s back on track');
  });

  it('doesn’t blame the company when you needed the money, and names the stock you swapped to', () => {
    const [money] = cards(call({ kind: 'sold', sold: sale('need-money') }), demoQuil);
    expect(money!.points).toBeUndefined();
    expect(money!.link).toMatchObject({ to: { name: 'plan' } });
    expect(cards(call({ kind: 'sold', sold: sale('better-idea', { swappedFor: 'TIDE' }) }), demoQuil)[0]!.lines[0]).toMatch(/gave QUIL’s place to TIDE/);
  });

  it('leaves a stock you own alone when something did happen', () => {
    const c = call({ kind: 'added', slot: 1 });
    expect(judgeCards(c, demoQuil, [{ kind: 'dive', text: 'x' }], 4, NOW)).toEqual([]);
    expect(cards(c, demoQuil)).toHaveLength(1);
  });
});

const dir = new URL('../../../../research/', import.meta.url);
const real: Report[] = readdirSync(dir).filter((f) => /^2.*\.json$/.test(f)).sort()
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')).picks ?? []).map((p: { pick: Report }) => ({ ...p.pick, chapters: [], priceHistory: [], createdAt: '2026-11-08T07:00:00.000Z' }));

describe('on what the research really found', () => {
  const calls: PastCall[] = [
    call({ kind: 'added', slot: 1 }),
    ...[...CALL_REASONS.pass, 'Too much debt', 'Not for me', undefined].map((reason) => call({ reason })),
    ...[...CALL_REASONS.watchlist, 'See if the boss stays', undefined].map((reason) => call({ kind: 'watchlist', reason })),
    ...SELL_REASONS.map((s) => call({ kind: 'sold', sold: sale(s.id) })),
  ];
  const ADVICE = /\b(you should|must (buy|sell)|buy now|sell now|will (go up|rise|win)|guarantee\w*|beat the market)\b/i;

  it('no quiet look-back is left with only an empty “Since then”', () => {
    expect(real.length).toBeGreaterThanOrEqual(30);
    for (const r of real) for (const c of calls) {
      const cs = cards({ ...c, id: r.id, ticker: r.ticker, name: r.name }, r);
      const label = `${r.ticker} ${c.kind} ${c.reason ?? c.sold?.reason ?? ''}`;
      expect(cs.length, label).toBeGreaterThan(0);
      expect(textOf(cs), label).not.toMatch(/undefined|null|NaN|Infinity/);
      expect(cs.map((x) => [x.title, ...x.lines].join(' ')).join(' '), label).not.toMatch(ADVICE);
    }
  });

  it('gives a pass something of the company’s own for every one-tap reason', () => {
    for (const r of real) for (const reason of CALL_REASONS.pass) {
      const [c] = cards(call({ reason, ticker: r.ticker, name: r.name }), r);
      const own = [r.whatTheyDo, ...r.bear, ...r.mustGoRight, ...r.sections.map((s) => s.verdict)].filter((x): x is string => !!x);
      const has = own.some((x) => textOf([c!]).includes(x)) || (c!.kind === 'price' && /One share cost/.test(c!.lines[0]!));
      expect(has, `${r.ticker}: ${reason}`).toBe(true);
    }
  });

  it('still says where to look when the research can’t load', () => {
    for (const c of calls) for (const x of cards(c, null)) {
      expect(x.link || x.kind === 'slot', `${c.kind} ${c.reason}`).toBeTruthy();
      expect(textOf([x])).not.toMatch(/undefined|null|NaN/);
    }
  });
});
