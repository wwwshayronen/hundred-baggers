import { describe, expect, it } from 'vitest';
import { href, parse, type Route } from './routes.ts';

describe('routes', () => {
  it('round-trips every route', () => {
    const routes: Route[] = [
      { name: 'today' },
      { name: 'report', id: 'r 1' },
      { name: 'report', id: 'r1', tab: 'numbers' },
      { name: 'report', id: 'r1', tab: 'numbers', focus: ['roic', 'freeCashFlow'] },
      { name: 'compare', a: 'a', b: 'b' },
      { name: 'simulate' },
      { name: 'simulate', focus: ['road'] },
      { name: 'learn', term: 'roic' },
      { name: 'lesson', id: 'two-engines' },
      { name: 'practice' },
      { name: 'practice', lead: 'nwnd-2026-12-09' },
      { name: 'tip' },
      { name: 'tip', q: 'Northwind Labs' },
      { name: 'tips' },
      { name: 'tips', key: 'zephyr-hydrogen' },
      { name: 'setup', section: 'notify' },
      { name: 'setup', section: 'demo' },
      { name: 'sell', slot: 3 },
      { name: 'plan' },
      { name: 'plan', step: 'ready' },
      { name: 'words' },
      { name: 'undecided' },
      { name: 'checkup' },
      { name: 'find' },
      { name: 'portfolio', slot: 2 },
      { name: 'portfolio', slot: 2, check: true },
      { name: 'find', traits: ['highRoic', 'runway'] },
    ];
    for (const r of routes) expect(parse(href(r))).toEqual(r.name === 'compare' ? r : JSON.parse(JSON.stringify(r)));
  });

  it('ignores unknown report tabs and empty focus lists', () => {
    expect(parse('#/report/r1/nope/roic')).toEqual({ name: 'report', id: 'r1' });
    expect(parse('#/report/r1/story/')).toEqual({ name: 'report', id: 'r1', tab: 'story' });
    expect(parse('#/simulate/')).toEqual({ name: 'simulate' });
  });

  it('sends a bad sell slot back to My 10', () => {
    expect(parse('#/sell/0')).toEqual({ name: 'portfolio' });
    expect(parse('#/sell/abc')).toEqual({ name: 'portfolio' });
    expect(parse('#/sell')).toEqual({ name: 'portfolio' });
  });

  it('keeps only known traits on Find, in the catalogue order', () => {
    expect(parse('#/find/runway,nope,highRoic,runway')).toEqual({ name: 'find', traits: ['highRoic', 'runway'] });
    expect(parse('#/find/nope')).toEqual({ name: 'find' });
  });

  it('survives broken encoding', () => {
    expect(parse('#/report/%E0%A4%A')).toEqual({ name: 'report', id: '%E0%A4%A' });
  });
});
