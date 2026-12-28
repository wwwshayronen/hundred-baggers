import { describe, expect, it } from 'vitest';
import type { Report } from '@hb/shared';
import { type TraitId,
  countsIfAdded, pickToDrop, pickingLine, presetCount, MARK_LEGEND,
  COURSE_TRAITS, TRAITS, TRAIT_PRESETS, cleanTraits, companiesLike, likeSearch, matchPicks, sharedLine, traitsHad, findByTraits, missLine, resultHeadline, rowSentence, traitCounts, traitFacts, type TraitFacts,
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
    expect(f).toMatchObject({ exchange: 'NASDAQ', checks: { runway: 'pass' }, grades: { safety: 'ok' } });
  });
});

describe('the match on a report', () => {
  const a = items[0]!.facts; // pppupu · ggg · NASDAQ
  it('lists what a company has, in catalogue order', () => {
    expect(traitsHad(a).map((t) => t.id)).toEqual(['growing', 'profitable', 'highRoic', 'safe', 'runway', 'moat', 'owners', 'easyBuy']);
    expect(traitsHad(undefined)).toEqual([]);
  });
  it('says how it matches what you look for', () => {
    expect(matchPicks(a, [])).toBeNull();
    expect(matchPicks(a, ['highRoic', 'runway', 'owners'])!.line).toBe('Has all 3 things you look for');
    const m = matchPicks(a, ['price', 'runway', 'bogus' as TraitId])!;
    expect([m.hits, m.total, m.line]).toEqual([1, 2, 'Has 1 of the 2 things you look for']);
    expect(m.has.map((h) => h.trait.id)).toEqual(['runway', 'price']);
    expect(matchPicks(a, ['coffeeCan'])!.line).toBe('Doesn’t have the one thing you look for — yet');
    expect(matchPicks(items[3]!.facts, ['runway', 'moat'])!.line).toBe('Has none of the 2 things you look for — yet');
  });
  it('finds companies like this: most shared first, never itself, never alike by listing alone', () => {
    const like = companiesLike('a', a, items, facts);
    expect(like.map((r) => r.item.id)).toEqual(['b', 'c']);
    expect(like[0]!.shared.map((t) => t.id)).toEqual(['profitable', 'highRoic', 'safe', 'runway', 'owners']); // 5 shared, same as c — the better fit leads
    expect(companiesLike('d', items[3]!.facts, items, facts)).toEqual([]); // only growing + easy to buy
    expect(companiesLike('a', a, items, facts, 1)).toHaveLength(1);
  });
  it('searches for more like it by its rarest traits', () => {
    const counts = traitCounts(items, facts);
    expect(likeSearch(a, counts)).toEqual(['safe', 'runway', 'moat']); // each found in 2 of 4; ties in catalogue order
    expect(likeSearch(a, counts)).toHaveLength(3);
    expect(likeSearch(a, counts)).not.toContain('easyBuy');
  });
  it('shortens long trait lists and points the course at its three traits', () => {
    const t = TRAITS.slice(0, 4);
    expect(sharedLine(t.slice(0, 1))).toBe('Growing strongly');
    expect(sharedLine(t.slice(0, 3))).toBe('Growing strongly, Makes real money and Earns a lot on its money');
    expect(sharedLine(t)).toBe('Growing strongly, Makes real money and 2 more');
    expect(COURSE_TRAITS).toEqual(['highRoic', 'runway', 'owners']);
  });
});

describe('Find polish', () => {
  it('says a starting point with no matches as words, and every count as a sentence', () => {
    expect(presetCount(0)).toEqual({ text: 'None yet', label: 'No company has all of these yet — shows the closest' });
    expect(presetCount(1).label).toBe('1 company has all of these');
    expect(presetCount(3)).toEqual({ text: '3', label: '3 companies have all of these' });
  });
  it('explains every kind of mark, and never in advice words', () => {
    expect(MARK_LEGEND.map((m) => m.has)).toEqual(['yes', 'maybe', 'no']);
    const all = [...MARK_LEGEND.map((m) => m.line), ...TRAITS.map((t) => t.why)].join(' ');
    expect(all).not.toMatch(/\b(buy now|should buy|will rise|price target|guaranteed|sure thing)\b/i);
  });
});

describe('while you pick', () => {
  const f = (i: Item) => i.facts;
  it('says how many each trait would leave, and that is what you get', () => {
    expect(countsIfAdded(items, [], f)).toEqual(traitCounts(items, f));
    const picked: TraitId[] = ['highRoic', 'owners'];
    const counts = countsIfAdded(items, picked, f);
    for (const t of TRAITS) expect(counts[t.id]).toBe(findByTraits(items, [...new Set([...picked, t.id])], f).all.length);
  });
  it('offers the pick to let go of that brings back the most, with a true count', () => {
    const picked: TraitId[] = ['moat', 'coffeeCan', 'highRoic'];
    expect(findByTraits(items, picked, f).all).toHaveLength(0);
    expect(pickToDrop(items, picked, f)).toMatchObject({ trait: { id: 'coffeeCan' }, left: 2 });
    expect(findByTraits(items, ['moat', 'highRoic'], f).all).toHaveLength(2);
    expect(pickToDrop(items, ['moat'], f)).toBeNull();
    expect(pickToDrop(items.slice(3), ['moat', 'coffeeCan'], f)).toBeNull();
  });
  it('keeps one plain line on who is left', () => {
    const named = items.map((i) => ({ ...i, ticker: i.id.toUpperCase() }));
    const say = (p: TraitId[], from = named) => pickingLine(findByTraits(from, p, (i) => i.facts), p.length);
    expect(say(['highRoic'])).toEqual({ head: '3 of 5 companies have it', sub: 'B, A and C', button: 'See them' });
    expect(say(['coffeeCan'], named.slice(3))).toEqual({ head: 'No company has it yet', sub: 'Try another trait.', button: null });
    expect(say(['moat', 'coffeeCan'])).toMatchObject({ head: 'No company has both yet', button: 'See closest' });
  });
});
