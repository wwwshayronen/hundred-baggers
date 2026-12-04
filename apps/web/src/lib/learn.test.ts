import { describe, expect, it } from 'vitest';
import { GLOSSARY } from './glossary.ts';
import { ALL_TERMS, findTerm, LEARN_SECTIONS, searchLearn } from './learn.ts';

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

  it('returns everything for an empty query', () => {
    expect(searchLearn('   ')).toBe(LEARN_SECTIONS);
  });

  it('finds terms by name, pro name, other names and explanation, ignoring case and accents', () => {
    const ids = (q: string) => searchLearn(q).flatMap((s) => s.terms.map((t) => t.id));
    expect(ids('ROIC')).toContain('roic');
    expect(ids('p/e')).toContain('peRatio');
    expect(ids('Diversification')).toEqual(['diversification']);
    expect(ids('debt')).toContain('netCash');
    expect(ids('snowball')).toEqual(['compounding']);
    expect(ids('MOAT')).toContain('moat');
  });

  it('needs every word to match and drops empty sections', () => {
    const r = searchLearn('cash debt');
    expect(r.map((s) => s.id)).toEqual(['numbers']);
    expect(searchLearn('zzz-nothing')).toEqual([]);
  });

  it('findTerm handles missing ids', () => {
    expect(findTerm(undefined)).toBeUndefined();
    expect(findTerm('nope')).toBeUndefined();
  });
});
