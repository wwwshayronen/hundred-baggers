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
      { name: 'setup', section: 'notify' },
    ];
    for (const r of routes) expect(parse(href(r))).toEqual(r.name === 'compare' ? r : JSON.parse(JSON.stringify(r)));
  });

  it('ignores unknown report tabs and empty focus lists', () => {
    expect(parse('#/report/r1/nope/roic')).toEqual({ name: 'report', id: 'r1' });
    expect(parse('#/report/r1/story/')).toEqual({ name: 'report', id: 'r1', tab: 'story' });
    expect(parse('#/simulate/')).toEqual({ name: 'simulate' });
  });

  it('survives broken encoding', () => {
    expect(parse('#/report/%E0%A4%A')).toEqual({ name: 'report', id: '%E0%A4%A' });
  });
});
