import { readFileSync, readdirSync } from 'node:fs';
import { DEFAULT_RESEARCH_SETTINGS as D, SECTOR_OPTIONS } from '@hb/shared';
import { describe, expect, it } from 'vitest';
import type { TraitFacts } from './findTraits.ts';
import { filterValue, huntCheck, huntSentence, leftOutBy, marketOf, narrowestLine, sameFilters, skipSectorOf } from './huntCheck.ts';

const co = (f: Partial<TraitFacts> = {}) => ({ facts: { exchange: 'NASDAQ', sector: 'Software', marketCapUsd: 400e6, roicPct: 20, insiderPct: 15, ...f } });

describe('what the filters add up to', () => {
  it('says the standard filters in one plain description', () => {
    expect(huntSentence(D)).toBe('Companies worth up to $1B that earn at least 15% a year on their money and are at least 10% owned by the people who run them. Listed in the US, Canada, the UK, Europe or Israel. No biotech, mining or crypto.');
  });
  it('leaves out what you don’t filter on', () => {
    expect(huntSentence({ ...D, minRoicPct: 0, minInsiderPct: 0, markets: ['US'], avoidSectors: [] }))
      .toBe('Companies worth up to $1B, whatever they earn and whoever owns them. Listed in the US.');
    expect(filterValue('minRoicPct', { ...D, minRoicPct: 0 })).toBe('Any');
    expect(filterValue('markets', { ...D, markets: [] })).toMatch(/pick at least one/);
  });
  it('compares filters whatever order they were tapped in', () => {
    expect(sameFilters(D, { ...D, markets: [...D.markets].reverse() })).toBe(true);
    expect(sameFilters(D, { ...D, minRoicPct: 16 })).toBe(false);
  });
});

describe('which filter leaves a company out', () => {
  it('knows the market of the exchanges in the research', () => {
    expect(['NASDAQ', 'NYSE American', 'OTCQX', 'TSX', 'LSE AIM', 'XETRA', 'WSE', 'TASE', 'ASX', 'TYO', 'London AIM', 'Oslo Børs'].map(marketOf))
      .toEqual(['US', 'US', 'US', 'Canada', 'UK', 'Europe', 'Europe', 'Israel', 'Australia', 'Asia', 'UK', 'Europe']);
    expect(marketOf('DEMO')).toBeNull();
  });
  it('reads sectors without mistaking look-alikes', () => {
    expect(skipSectorOf('Data mining software', SECTOR_OPTIONS)).toBeNull();
    expect(skipSectorOf('Gold mining', SECTOR_OPTIONS)).toBe('Mining');
    expect(skipSectorOf('Medical devices', SECTOR_OPTIONS)).toBeNull();
    expect(skipSectorOf('Homebuilding', ['Banks'])).toBeNull();
  });
  it('never rules a company out for a number nobody found', () => {
    const unknown = co({ roicPct: null, insiderPct: null, marketCapUsd: null, exchange: undefined }).facts;
    for (const k of ['maxMarketCapUsd', 'minRoicPct', 'minInsiderPct', 'markets', 'avoidSectors'] as const) expect(leftOutBy(k, D, unknown)).toBeNull();
  });
  it('a company right on the line fits', () => {
    expect(leftOutBy('minRoicPct', D, co({ roicPct: 15 }).facts)).toBeNull();
    expect(leftOutBy('maxMarketCapUsd', D, co({ marketCapUsd: 1e9 }).facts)).toBeNull();
  });
});

describe('how strict it is together', () => {
  it('counts who fits and names the filter that costs most on its own', () => {
    const r = huntCheck(D, [co(), co(), co({ insiderPct: 4 }), co({ insiderPct: 5 }), co({ roicPct: 5, marketCapUsd: 2e9 })])!;
    expect([r.fit.length, r.total, r.strictness]).toEqual([2, 5, 'strict']);
    expect(r.narrowest).toEqual({ key: 'minInsiderPct', alone: 2, total: 2 });
    expect(r.out.at(-1)!.why).toEqual(['Worth $2.0B', 'Earns 5% on its money']);
    const l = narrowestLine(r.narrowest!);
    expect(`${l.name} ${l.rest}`).toBe('Insider ownership narrows it most: it leaves out 2 companies that fit everything else.');
  });
  it('says nothing on too little research', () => {
    expect(huntCheck(D, [co(), co()])).toBeNull();
    expect(huntCheck(D, [{}, {}, {}, {}, {}, {}])).toBeNull();
  });
  it('doesn’t call filters too strict when Claude never looked in that market', () => {
    const cos = Array.from({ length: 6 }, () => co());
    expect(huntCheck({ ...D, markets: ['Asia'] }, cos)).toMatchObject({ strictness: 'unknown', narrowest: null });
    expect(huntCheck({ ...D, minRoicPct: 40 }, cos)!.strictness).toBe('nothing');
  });
  it('only gets stricter as a filter moves up, on the real research', () => {
    const dir = new URL('../../../../research/', import.meta.url);
    const real = readdirSync(dir).filter((f) => /^2.*\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')).picks)
      .map(({ pick }) => {
        const v = (key: string) => pick.sections.flatMap((s: { metrics: { key: string; value: number | null }[] }) => s.metrics).find((m: { key: string }) => m.key === key)?.value ?? null;
        return { facts: { exchange: pick.exchange, sector: pick.sector, marketCapUsd: v('marketCap'), roicPct: v('roic'), insiderPct: v('insiderOwnership') } };
      });
    expect(real.length).toBeGreaterThan(20);
    const counts = [0, 10, 20, 30, 40].map((minRoicPct) => huntCheck({ ...D, minRoicPct }, real)!.fit.length);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });
});
