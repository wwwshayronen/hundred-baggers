import { describe, expect, it } from 'vitest';
import type { Report } from '@hb/shared';
import {
  TRAITS, TRAIT_PRESETS, cleanTraits, findByTraits, missLine, resultHeadline, rowSentence, traitCounts, traitFacts, type TraitFacts,
} from './findTraits.ts';

type Item = { id: string; fitScore: number; createdAt: string; facts?: TraitFacts };
const C = { p: 'pass', u: 'unclear', f: 'fail' } as const;
const G = { g: 'good', o: 'ok', b: 'bad' } as const;
// checks: highRoic, runway, ownerOperator, valuation, moat, coffeeCan · grades: growth, profitability, safety
const item = (id: string, fitScore: number, exchange: string, checks: string, grades: string, day = '2026-12-01'): Item => {
  const keys = ['highRoic', 'runway', 'ownerOperator', 'valuation', 'moat', 'coffeeCan'];
  const ids = ['growth', 'profitability', 'safety'] as const;
  return {
    id, fitScore, createdAt: `${day}T06:00:00.000Z`,
    facts: {
      exchange,
      checks: Object.fromEntries(keys.map((k, i) => [k, C[checks[i] as keyof typeof C]])),
      grades: Object.fromEntries(ids.map((k, i) => [k, G[grades[i] as keyof typeof G]])),
    },
  };
};
const items = [
  item('a', 7.4, 'NASDAQ', 'pppupu', 'ggg'),
  item('b', 8.2, 'LSE AIM', 'ppppfp', 'ogg'),
  item('c', 5.6, 'OTCQX', 'pupppu', 'ggo'),
  item('d', 4.4, 'NYSE', 'ffuuff', 'gbb'),
  { id: 'e', fitScore: 6, createdAt: '2026-12-02T06:00:00.000Z' },
];
const facts = (r: Item) => r.facts;

describe('findTraits', () => {
  it('reads checklist lines, section grades and where it trades', () => {
    const f = items[0]!.facts!;
    const read = (id: string) => TRAITS.find((t) => t.id === id)!.read(f);
    expect(read('runway')).toBe('yes');
    expect(read('price')).toBe('maybe');
    expect(read('coffeeCan')).toBe('maybe');
    expect(read('growing')).toBe('yes');
    expect(read('easyBuy')).toBe('yes');
    expect(TRAITS.find((t) => t.id === 'easyBuy')!.read(items[1]!.facts!)).toBe('no');
    expect(TRAITS.find((t) => t.id === 'easyBuy')!.read({ exchange: 'DEMO' })).toBe('unknown');
    expect(TRAITS.find((t) => t.id === 'moat')!.read({})).toBe('unknown');
  });

  it('finds the companies with every picked trait, best fit first, and the ones that miss by one', () => {
    const r = findByTraits(items, ['highRoic', 'runway'], facts);
    expect(r.all.map((x) => x.item.id)).toEqual(['b', 'a']);
    expect(r.close.map((x) => x.item.id)).toEqual(['c']);
    expect(r.total).toBe(5);
  });

  it('has no near misses with a single trait, and nothing at all with none', () => {
    expect(findByTraits(items, ['moat'], facts).close).toEqual([]);
    expect(findByTraits(items, [], facts)).toEqual({ all: [], close: [], total: 5 });
  });

  it('treats a report without facts as having none of the traits', () => {
    const r = findByTraits(items, ['growing'], facts);
    expect(r.all.map((x) => x.item.id)).toEqual(['a', 'c', 'd']);
  });

  it('counts each trait across companies', () => {
    const n = traitCounts(items, facts);
    expect(n.highRoic).toBe(3);
    expect(n.moat).toBe(2);
    expect(n.easyBuy).toBe(2);
  });

  it('keeps known ids once, in catalogue order', () => {
    expect(cleanTraits(['runway', 'nope', 'highRoic', 'runway'])).toEqual(['highRoic', 'runway']);
  });

  it('every preset uses known traits and narrows to at least two', () => {
    for (const p of TRAIT_PRESETS) {
      expect(cleanTraits(p.traits)).toHaveLength(p.traits.length);
      expect(p.traits.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('says how many have them in plain words', () => {
    expect(resultHeadline(findByTraits(items, ['highRoic', 'runway'], facts), 2)).toBe('2 of 5 companies have both');
    expect(resultHeadline(findByTraits(items, ['coffeeCan'], facts), 1)).toBe('1 of 5 companies has it');
    expect(resultHeadline(findByTraits(items, ['highRoic', 'runway', 'growing'], facts), 3)).toBe('1 of 5 companies has all 3');
    expect(resultHeadline(findByTraits(items, ['coffeeCan', 'easyBuy'], facts), 2)).toBe('No company has both yet');
    expect(resultHeadline(findByTraits(items, ['coffeeCan', 'easyBuy', 'runway'], facts), 3)).toBe('No company has all 3 yet');
  });

  it('names what a near miss is missing and reads a row as one sentence', () => {
    const r = findByTraits(items, ['highRoic', 'runway', 'moat'], facts);
    const c = r.close.find((x) => x.item.id === 'c')!;
    expect(missLine(c)).toBe('Long runway to grow (not proven yet)');
    expect(rowSentence(c)).toBe('Has Earns a lot on its money and Hard to copy. Long runway to grow: not proven yet.');
  });

  it('takes the facts from a full report', () => {
    const f = traitFacts({
      exchange: 'NASDAQ',
      checklist: [{ key: 'runway', label: 'Long runway', status: 'pass', note: '' }],
      sections: [{ id: 'safety', title: '', verdict: '', grade: 'ok', metrics: [] }],
    } as Pick<Report, 'exchange' | 'checklist' | 'sections'>);
    expect(f).toEqual({ exchange: 'NASDAQ', checks: { runway: 'pass' }, grades: { safety: 'ok' } });
  });
});
