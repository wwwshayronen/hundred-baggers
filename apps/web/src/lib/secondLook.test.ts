import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { Report } from '@hb/shared';
import { demoKora } from '../api/demoData.ts';
import { CALL_REASONS } from './decisionNote.ts';
import { cleanLookBack, review } from './lookBack.ts';
import { askLine, lastLook, lookCards, priceYardstick, waitingFor, watchCall, type WatchedStock } from './secondLook.ts';

const stock = (extra: Partial<WatchedStock> = {}): WatchedStock => ({ id: 'd3', ticker: 'KORA', name: 'Kora Biofoods', fitScore: 6.1, createdAt: '2026-10-17T07:00:00.000Z', decidedAt: '2026-10-19T07:00:00.000Z', ...extra });
const NOW = new Date('2026-12-30T10:00:00.000Z');
const sold = { at: '2026-12-04T10:00:00.000Z', addedAt: '2026-07-01T10:00:00.000Z', reason: 'story-broke' as const };

describe('a second look at a watched stock', () => {
  it('knows what each one-tap reason waits for', () => {
    expect(CALL_REASONS.watchlist.map((r) => waitingFor({ decisionNote: r }))).toEqual([['price'], ['results'], ['understand'], ['slot']]);
  });

  it('reads your own words, and admits when it can’t place them', () => {
    expect(waitingFor({ decisionNote: 'Good business, but the price feels high. Wait for next results.' })).toEqual(['price', 'results']);
    expect(waitingFor({ decisionNote: 'Buy if growth stays above 20% next year' })).toEqual(['results']);
    expect(waitingFor({ decisionNote: 'See if the new boss stays' })).toEqual(['own']);
    expect(waitingFor({ decisionNote: 'See if it raises prices again' })).toEqual(['own']);
    expect(waitingFor({})).toEqual(['none']);
  });

  it('treats a stock you sold as one that must earn its place again, until you give a new reason', () => {
    expect(waitingFor({ decisionNote: 'Sold — the price dropped a lot.', sold })).toEqual(['sold']);
    expect(waitingFor({ sold })).toEqual(['sold']);
    expect(waitingFor({ decisionNote: 'I want to see the next results first.', sold })).toEqual(['results']);
  });

  it('answers with the research’s own price, yardstick and points to look for', () => {
    const [price, results] = lookCards(stock({ decisionNote: 'The price feels high. Wait for results.' }), demoKora, 4, NOW);
    expect(price!.lines[0]).toMatch(/212p \(£2\.12\)/);
    expect(price!.lines[1]).toMatch(/28× its yearly profit.*only 22× later, which is about 170p a share/);
    expect(results!.points).toEqual([
      { label: 'Good signs', items: ['Two new grocery chains a year', 'Margins rise as it grows'] },
      { label: 'Warning signs', items: ['Sales grow less than 10% for a year', 'It borrows to keep growing'] },
    ]);
  });

  it('says whether there is room, and never leaves you without a next step when the research is missing', () => {
    const s = stock({ decisionNote: 'No free slot right now.' });
    expect(lookCards(s, null, 4)[0]!.lines[0]).toMatch(/^Yes: 4 of your 10 slots are open/);
    expect(lookCards(s, null, 0)[0]!.lines[0]).toMatch(/^Not yet/);
    for (const decisionNote of ['The price feels high', 'Next results', 'See if the boss stays', undefined]) {
      const [c] = lookCards(stock({ decisionNote }), null, 4, NOW);
      expect(c!.link).toBeTruthy();
      expect(c!.lines.join()).not.toMatch(/undefined|null|NaN/);
    }
  });

  it('keeps “not yet” for this watch only, through a save', () => {
    const s = stock();
    const log = cleanLookBack({ reviews: { d3: review(watchCall(s), 'same', '', NOW) } });
    expect(lastLook(log, s)?.at).toBe(NOW.toISOString());
    expect(lastLook(log, { ...s, decidedAt: '2026-12-30T09:00:00.000Z' })).toBeNull();
    const out = stock({ sold });
    expect(watchCall(out)).toMatchObject({ kind: 'sold', at: sold.at });
  });

  it('asks one fitting question', () => {
    expect(askLine(['price'], 'KORA')).toBe('So, has it happened?');
    expect(askLine(['price', 'results'], 'KORA')).toMatch(/what you were waiting for/);
    expect(askLine(['none'], 'KORA')).toBe('What about KORA now?');
  });
});

const dir = new URL('../../../../research/', import.meta.url);
const real: Report[] = readdirSync(dir).filter((f) => /^2.*\.json$/.test(f)).sort()
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')).picks ?? []).map((p: { pick: Report }) => ({ ...p.pick, chapters: [], priceHistory: [], createdAt: '2026-12-01T07:00:00.000Z' }));

describe('a second look on what the research really found', () => {
  it('has something of the company’s own to say for every reason', () => {
    expect(real.length).toBeGreaterThanOrEqual(30);
    for (const r of real) {
      const cards = lookCards(stock({ ticker: r.ticker, name: r.name, decisionNote: CALL_REASONS.watchlist.join('. ') }), r, 3, NOW);
      expect(cards.map((c) => c.kind)).toEqual(['price', 'results', 'understand', 'slot']);
      expect(cards.flatMap((c) => c.lines).join(' '), r.ticker).not.toMatch(/undefined|null|NaN|Infinity/);
      expect(cards[1]!.points?.length, r.ticker).toBeGreaterThan(0);
    }
  });

  it('never calls the price high when the research counts on paying more later', () => {
    for (const r of real) {
      const { multipleNow: now, multipleFair: fair } = r.twinEngines;
      const line = priceYardstick(r);
      if (now && fair && fair / now >= 1.1) expect(line, r.ticker).toMatch(/wasn’t high/);
      if (now && fair && Math.abs(fair / now - 1) < 0.1) expect(line, r.ticker).toMatch(/neither high nor low/);
      if (!now || !fair) expect(line, r.ticker).toBeNull();
    }
  });
});
