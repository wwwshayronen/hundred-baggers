import { describe, expect, it } from 'vitest';
import { GLOSSARY } from './glossary.ts';
import { ALL_TERMS, findLearnWord, findTerm, lookUp, RESEARCH_WORDS, WORD_COUNT } from './learn.ts';
import { PLAIN_WORDS } from './plainWords.ts';

describe('investing words guide', () => {
  it('has unique ids and covers every metric ⓘ explainer', () => {
    const ids = ALL_TERMS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const key of Object.keys(GLOSSARY)) expect(findTerm(key)?.pro).toBe(GLOSSARY[key as keyof typeof GLOSSARY].term);
  });

  it('every term has a plain explanation and a reason it matters', () => {
    for (const t of ALL_TERMS) {
      expect(t.what.length).toBeGreaterThan(20);
      expect(t.why.length).toBeGreaterThan(20);
    }
  });

  it('findTerm handles missing ids', () => {
    expect(findTerm(undefined)).toBeUndefined();
    expect(findTerm('nope')).toBeUndefined();
  });
});

describe('look up a word', () => {
  const named = (q: string) => lookUp(q).named.map((w) => w.id);

  it('knows every money word the research underlines', () => {
    for (const w of PLAIN_WORDS) expect(lookUp(w.label).named.length, w.label).toBeGreaterThan(0);
  });

  it('explains each word once: no double ids, no money word next to its own longer entry', () => {
    const ids = [...ALL_TERMS, ...RESEARCH_WORDS].map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(WORD_COUNT).toBe(ids.length);
    expect(named('dilution')).toEqual(['shareCount']);
    expect(named('OTC')).toEqual(['otc']);
  });

  it('leads with the word itself, then names that contain it', () => {
    expect(named('margin')[0]).toBe('margin');
    expect(named('margin')).toEqual(expect.arrayContaining(['grossMargin', 'operating-margin']));
    expect(named('moat')[0]).toBe('moat');
  });

  it('finds other spellings, acronyms in small letters, half-typed words, plurals and whole questions', () => {
    expect(named('diluted')).toContain('shareCount');
    expect(named('ebitda')).toEqual(['ebitda']);
    expect(named('10-k')).toContain('filing');
    expect(named('p/e')).toContain('peRatio');
    expect(named('ROIC')[0]).toBe('roic');
    expect(named('market cap')[0]).toBe('marketCap');
    expect(named('backl')).toEqual(['backlog']);
    expect(named('moats')).toContain('moat');
    expect(named('limit orders')).toContain('limit-order');
    expect(named('what is a dividend?')).toEqual(['dividend']);
    expect(named('stocks')[0]).toBe('stock');
    expect(named('snowball')).toEqual(['compounding']);
    expect(named('debt')).toContain('netCash');
  });

  it('matches from the start of a word only, and keeps mere mentions apart', () => {
    expect(named('sec')).toEqual(['sec']);
    expect(lookUp('sec').mentioned.map((w) => w.id)).not.toContain('spread');
    const { named: n, mentioned: m } = lookUp('sales');
    expect(m.length).toBeGreaterThan(0);
    expect(m.filter((w) => n.includes(w))).toEqual([]);
  });

  it('says nothing for an empty box, punctuation or nonsense', () => {
    for (const q of ['', '   ', '?', '-', 'zzz-nothing']) expect(lookUp(q), q).toEqual({ named: [], mentioned: [] });
  });

  it('opens a link to either kind of word', () => {
    expect(findLearnWord('backlog')?.title).toBe('Backlog');
    expect(findLearnWord('roic')).toBe(findTerm('roic'));
    expect(findLearnWord('your-words')).toBeUndefined();
  });
});
