import { describe, expect, it } from 'vitest';
import { checkLine, researchLine } from './holdingNow.ts';

const now = Date.parse('2026-12-31T12:00:00Z');
const ago = (d: number) => new Date(now - d * 864e5).toISOString();
const r = { mustGoRight: ['a', 'b'], killSwitches: ['c'] };
const check = (d: number, keep: ('good' | 'unsure' | 'bad')[] = ['good', 'good']) => ({ at: ago(d), keep, rethink: ['good' as const] });

describe('checkLine', () => {
  it('says when a check is due, and whether you ever looked', () => {
    expect(checkLine({ addedAt: ago(120) }, r, null, now)).toEqual({ tone: 'due', text: 'Due now · not checked yet' });
    expect(checkLine({ addedAt: ago(200), storyCheck: check(100) }, r, null, now)).toEqual({ tone: 'due', text: 'Due now · last checked Sep 22' });
  });
  it('says how the last one came out until the next is due', () => {
    expect(checkLine({ addedAt: ago(200), storyCheck: check(10) }, r, null, now)).toEqual({ tone: 'good', text: 'The story still holds · checked Dec 21' });
    expect(checkLine({ addedAt: ago(200), storyCheck: check(10, ['bad', 'good']) }, r, null, now)?.tone).toBe('bad');
  });
  it('a new stock can wait', () => {
    expect(checkLine({ addedAt: ago(5) }, r, null, now)).toEqual({ tone: 'none', text: 'First check in 3 months, or do it now' });
  });
  it('half-done answers come first', () => {
    expect(checkLine({ addedAt: ago(120) }, r, { keep: ['good', null], rethink: [null] }, now)?.text).toBe('1 of 3 answered · carry on');
    expect(checkLine({ addedAt: ago(120) }, r, { keep: ['good', 'bad'], rethink: ['good'] }, now)?.text).toBe('All answered, not saved yet');
  });
  it('nothing to check, no line; a check saved without answers has no verdict', () => {
    expect(checkLine({ addedAt: ago(120) }, { mustGoRight: [], killSwitches: [] }, null, now)).toBeNull();
    expect(checkLine({ addedAt: ago(120), storyCheck: { at: ago(10), keep: [], rethink: [] } }, r, null, now)?.text).toBe('Checked Dec 21 · next in 3 months');
  });
});

describe('researchLine', () => {
  const ch = (day: number, d: number) => ({ day, date: ago(d).slice(0, 10), title: 't', body: '', findings: [], scoreChange: 0 });
  it('counts only deep dives since you last looked', () => {
    const chapters = [ch(1, 200), ch(2, 50), ch(3, 2)];
    expect(researchLine({ addedAt: ago(190) }, { chapters }).text).toBe('2 new deep dives since you bought it');
    expect(researchLine({ addedAt: ago(190), storyCheck: check(10) }, { chapters }).text).toBe('1 new deep dive since your last check-up');
    expect(researchLine({ addedAt: ago(190), storyCheck: check(2) }, { chapters })).toEqual({ tone: 'none', text: 'Last deep dive Dec 29' });
  });
  it('the original pick is not a deep dive', () => {
    expect(researchLine({ addedAt: ago(300) }, { chapters: [ch(1, 200)] }).text).toBe('The story, the numbers and the risks');
  });
});
