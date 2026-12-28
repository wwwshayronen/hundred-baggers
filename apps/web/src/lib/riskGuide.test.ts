import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RISK_KINDS, riskKind, signalPlaces, watching } from './riskGuide.ts';

const drops = new URL('../../../../research/', import.meta.url);
const real: { ticker: string; bear: string[]; killSwitches: string[] }[] = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: (typeof real)[number] }[]).map(({ pick }) => pick));

describe('riskKind', () => {
  it('names the kinds in the real research the way a person would', () => {
    const want: [string, string[]][] = [
      ['NGVC', ['growth', 'margins', 'rivals', '-', 'trading']],
      ['KEYS', ['growth', 'rivals', 'people']],
      ['IXX', ['-', 'margins', 'debt', 'people']],
      ['PDEX', ['customers', 'growth', 'margins', 'people']],
      ['KRT', ['economy', 'accounts', 'rivals', 'payout', 'people']],
      ['CRAWA', ['trading', 'deals', 'economy', 'people']],
      ['TAM', ['rivals', 'margins', 'economy']],
    ];
    for (const [ticker, kinds] of want) {
      const r = real.find((x) => x.ticker === ticker)!;
      expect(r.bear.map((b) => riskKind(b)?.id ?? '-'), ticker).toEqual(kinds);
    }
  });

  it('places most real risks, and no kind swallows them all', () => {
    const all = real.flatMap((r) => r.bear.map((b) => riskKind(b)?.id));
    expect(all.filter(Boolean).length / all.length).toBeGreaterThan(0.8);
    for (const k of Object.keys(RISK_KINDS)) expect(all.filter((x) => x === k).length / all.length, k).toBeLessThan(0.3);
  });

  it('gives no label rather than a wrong one', () => {
    expect(riskKind('Deutsche Bank cut the shares to Hold')).toBeNull();
    expect(riskKind('')).toBeNull();
    // A word that only turns up at the end isn't the main point.
    expect(riskKind('One factory in Orlando, some single-source parts, and a 72-year-old founder with no successor.')).toBeNull();
  });
});

describe('signalPlaces', () => {
  it('says where you would see it', () => {
    expect(signalPlaces('Gross margin falls below about 25% for a full year.')).toEqual(['results']);
    expect(signalPlaces('The Radcliffe family sells a large part of its stake.')).toEqual(['dealings']);
    expect(signalPlaces('An FDA warning letter or recall on the 3870.')).toEqual(['news']);
    expect(signalPlaces('The dividend is cut or the founder starts selling shares.')).toEqual(['results', 'dealings']);
    expect(signalPlaces('Founders sell large stakes')).toEqual(['dealings']);
    // Selling isn't always the owners selling.
    expect(signalPlaces('A top customer cuts its contract.')).toEqual(['news']);
  });
  it('always has an answer for the real ones', () => {
    for (const r of real) for (const k of r.killSwitches) expect(signalPlaces(k).length, k).toBeGreaterThan(0);
  });
});

describe('watching', () => {
  const r = { mustGoRight: ['a', 'b'], killSwitches: ['c'] };
  const now = Date.parse('2026-12-28T10:00:00Z');
  const ago = (d: number) => new Date(now - d * 864e5).toISOString();
  it('says when the first check is, or that it is due', () => {
    expect(watching({ addedAt: ago(10) }, r, now)).toMatchObject({ due: false, line: 'You haven’t checked these yet. First check in 3 months.', keep: [null, null], rethink: [null] });
    expect(watching({ addedAt: ago(120) }, r, now)).toMatchObject({ due: true, line: 'You haven’t checked these yet. The first is due now.' });
  });
  it('brings back your last answers', () => {
    const w = watching({ addedAt: ago(200), storyCheck: { at: ago(20), keep: ['good', 'unsure'], rethink: ['good'] } }, r, now);
    expect(w).toMatchObject({ due: false, keep: ['good', 'unsure'], rethink: ['good'] });
    expect(w.line).toBe('Last checked Dec 8: 1 of 3 to find out. Next check in 2 months.');
  });
  it('drops answers that no longer line up with the research', () => {
    const w = watching({ addedAt: ago(200), storyCheck: { at: ago(20), keep: [], rethink: ['bad', 'good'] } }, r, now);
    expect([...w.keep, ...w.rethink]).toEqual([null, null, null]);
    expect(w.line).toBe('Last checked Dec 8. Next check in 2 months.');
  });
});
