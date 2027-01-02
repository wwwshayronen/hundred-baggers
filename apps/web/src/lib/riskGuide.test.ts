import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Metric, Section } from '@hb/shared';
import { RISK_KINDS, riskKind, riskNumbers, signalPlaces, watching } from './riskGuide.ts';

const drops = new URL('../../../../research/', import.meta.url);
const real: { ticker: string; bear: string[]; killSwitches: string[]; sections: Section[] }[] = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: (typeof real)[number] }[]).map(({ pick }) => pick));

describe('riskKind', () => {
  it('names the kinds in the real research the way a person would', () => {
    const want: [string, string[]][] = [
      ['NGVC', ['growth', 'margins', 'rivals', 'returns', 'trading']],
      ['KEYS', ['growth', 'rivals', 'people']],
      ['IXX', ['returns', 'margins', 'debt', 'people']],
      ['PDEX', ['customers', 'growth', 'margins', 'people']],
      ['KRT', ['economy', 'accounts', 'rivals', 'payout', 'people']],
      ['CRAWA', ['trading', 'deals', 'economy', 'people']],
      ['TAM', ['rivals', 'margins', 'economy']],
      ['IA', ['debt', 'customers', 'people']],
      ['HCKT', ['growth', 'fading', 'debt', 'leaving', 'people']],
      ['ET', ['growth', 'payout', 'customers', 'fading']],
      ['MEDI', ['price', 'growth', 'economy', 'payout']],
    ];
    for (const [ticker, kinds] of want) {
      const r = real.find((x) => x.ticker === ticker)!;
      expect(r.bear.map((b) => riskKind(b)?.id ?? '-'), ticker).toEqual(kinds);
    }
  });

  it('places most real risks, and no kind swallows them all', () => {
    const all = real.flatMap((r) => r.bear.map((b) => riskKind(b)?.id));
    expect(all.filter(Boolean).length / all.length).toBeGreaterThan(0.9);
    // New research says things in new words. Not a failure (the daily research must never break the check), but worth seeing.
    const newest = real.slice(-8).flatMap((r) => r.bear).filter((b) => !riskKind(b));
    if (newest.length > 3) console.warn(`riskGuide: ${newest.length} risks in the newest 8 companies have no heading:\n- ${newest.join('\n- ')}`);
    for (const k of Object.keys(RISK_KINDS)) expect(all.filter((x) => x === k).length / all.length, k).toBeLessThan(0.3);
  });

  it('gives no label rather than a wrong one', () => {
    expect(riskKind('Deutsche Bank cut the shares to Hold')).toBeNull();
    expect(riskKind('')).toBeNull();
    // A word that only turns up at the end isn't the main point.
    expect(riskKind('It opened a second site near Orlando in the spring, a long way from its 72-year-old founder.')).toBeNull();
  });

  it('tells apart kinds that sound alike', () => {
    const id = (t: string) => riskKind(t)?.id;
    expect(id('AI could shrink demand for consultants faster than it can sell AI tools.')).toBe('fading');
    expect(id('AI may make chat-robots cheap and common, and big rivals are racing in.')).toBe('rivals');
    expect(id('One supplier makes the key sensor, so a delay there stops new sales')).toBe('weakLink');
    expect(id('One customer is 78% of sales.')).toBe('customers');
    expect(id('About 36× profit: a slowdown could cut the price hard.')).toBe('price');
    expect(id('Profit per share grows only about 7% a year.')).toBe('growth');
  });
});

describe('riskNumbers', () => {
  const m = (key: Metric['key'], grade: Metric['grade'], value: number | null = 1) => ({ key, grade, value, label: key, unit: 'usd', explain: '', source: 'web-research' }) as Metric;
  const r = (...metrics: Metric[]) => ({ sections: [{ id: 'safety', title: '', verdict: '', grade: 'ok', metrics }] as Section[] });
  it('says whether a risk you can measure already shows', () => {
    const line = (a: Metric['grade'], b: Metric['grade']) => riskNumbers(RISK_KINDS.debt, r(m('netCash', a), m('freeCashFlow', b)))?.line;
    expect(line('bad', 'bad')).toMatch(/already shows/);
    expect(line('bad', 'good')).toMatch(/partly shows/);
    expect(line('good', 'good')).toMatch(/doesn’t show/);
    expect(line('ok', 'good')).toMatch(/okay so far/);
  });
  it('only shows a number that helps, without a verdict, when it does not measure the risk', () => {
    expect(riskNumbers(RISK_KINDS.people, r(m('insiderOwnership', 'bad')))).toMatchObject({ line: null, metrics: [{ key: 'insiderOwnership' }] });
  });
  it('leaves out numbers the research did not find, and kinds no number speaks to', () => {
    expect(riskNumbers(RISK_KINDS.returns, r(m('roic', 'ok', null)))).toBeNull();
    expect(riskNumbers(RISK_KINDS.price, r(m('peRatio', 'bad'), m('priceToFcf', 'ok', null)))?.metrics).toHaveLength(1);
    expect(riskNumbers(RISK_KINDS.rules, r(m('netCash', 'good')))).toBeNull();
  });
  it('has something to show for most real risks', () => {
    const all = real.flatMap((x) => x.bear.map((b) => { const k = riskKind(b); return !!k && !!riskNumbers(k, x); }));
    expect(all.filter(Boolean).length / all.length).toBeGreaterThan(0.6);
  });
});

describe('signalPlaces', () => {
  it('says where you would see it', () => {
    expect(signalPlaces('Gross margin falls below about 25% for a full year.')).toEqual(['results']);
    expect(signalPlaces('The Radcliffe family sells a large part of its stake.')).toEqual(['dealings']);
    expect(signalPlaces('An FDA warning letter or recall on the 3870.')).toEqual(['news']);
    expect(signalPlaces('The dividend is cut or the founder starts selling shares.')).toEqual(['results', 'dealings']);
    expect(signalPlaces('The founder or CEO sells most of their remaining shares.')).toEqual(['dealings']);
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
