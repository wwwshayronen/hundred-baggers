import { describe, expect, it } from 'vitest';
import { DEFAULT_RESEARCH_SETTINGS } from '@hb/shared';
import { FILTER_EXPLAINERS, capHint, hintFor, insiderHint, listJoin, marketsHint, roicHint, sectorsHint } from './filterHelp.ts';

describe('filter help', () => {
  it('explains company size with the 100× size it implies', () => {
    expect(capHint(1e9).text).toContain('$100B');
    expect(capHint(300e6).tone).toBe('good');
    expect(capHint(5e9).tone).toBe('bad');
  });

  it('explains return on capital in dollars', () => {
    expect(roicHint(15).text).toContain('$15 a year');
    expect(roicHint(15).tone).toBe('good');
    expect(roicHint(0).text).toMatch(/^Any/);
    expect(roicHint(30).text).toContain('Very strict');
    expect(roicHint(5).tone).toBe('ok');
  });

  it('explains insider ownership', () => {
    expect(insiderHint(10).text).toContain('at least 10%');
    expect(insiderHint(10).tone).toBe('good');
    expect(insiderHint(0).tone).toBe('bad');
    expect(insiderHint(40).text).toContain('Very strict');
  });

  it('describes markets and skipped sectors', () => {
    expect(marketsHint([]).tone).toBe('bad');
    expect(marketsHint(['US']).text).toContain('Only US');
    expect(sectorsHint([]).text).toContain('any industry');
    expect(sectorsHint(['Biotech', 'Mining', 'Crypto']).text).toBe('Claude won’t pick biotech, mining or crypto.');
    expect(listJoin(['Oil & gas'])).toBe('oil & gas');
  });

  it('has a hint and an explainer for every filter', () => {
    for (const key of Object.keys(FILTER_EXPLAINERS) as (keyof typeof FILTER_EXPLAINERS)[]) {
      expect(hintFor(key, DEFAULT_RESEARCH_SETTINGS).text.length).toBeGreaterThan(5);
      expect(FILTER_EXPLAINERS[key].tradeOff.length).toBeGreaterThan(20);
    }
  });
});
