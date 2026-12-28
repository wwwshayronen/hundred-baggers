import { readFileSync, readdirSync } from 'node:fs';
import type { StoryAnswer } from '@hb/shared';
import { describe, expect, it } from 'vitest';
import { checkStops, fillSame, isFix, lookUpUrl, readCheckDraft, sameAsLast, type Answers } from './checkPlan.ts';
import { goalPlace, signalPlaces } from './riskGuide.ts';

const now = Date.parse('2026-12-28T10:00:00Z');
const ago = (d: number) => new Date(now - d * 864e5).toISOString();
const r = {
  mustGoRight: ['Gross margin holds at 30% or better', 'A successor is named'],
  killSwitches: ['Sales fall for two years', 'The founder sells most of his stake or leaves without a clear successor'],
};

const drops = new URL('../../../../research/', import.meta.url);
const real: { ticker: string; mustGoRight: string[]; killSwitches: string[] }[] = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: (typeof real)[number] }[]).map(({ pick }) => pick));

describe('where to look', () => {
  it('reads an amount as one thing, not two', () => {
    expect(signalPlaces('Share-count growth slows to a few percent a year or less.')).toEqual(['results']);
    expect(signalPlaces('Louis Hall sells more shares or steps back without a clear successor.')).toEqual(['dealings', 'news']);
  });
  it('slow progress shows in results, a decision in the news', () => {
    expect(goalPlace('Fluent’s partner leads finally scale up in 2027 as promised.')).toBe('results');
    expect(goalPlace('Europe and Japan approvals for the 3870 arrive.')).toBe('news');
  });
});

describe('checkStops', () => {
  it('groups the questions by place, results first, and keeps their positions', () => {
    expect(checkStops(r).map((s) => [s.place, s.questions.map((q) => `${q.list}${q.i}`)])).toEqual([
      ['results', ['keep0', 'rethink0']], ['dealings', ['rethink1']], ['news', ['keep1']],
    ]);
    expect(checkStops(r)[1]!.questions[0]!.also).toEqual(['news']);
  });
  it('asks every real point exactly once', () => {
    expect(real.length).toBeGreaterThan(20);
    for (const p of real) {
      const qs = checkStops(p).flatMap((s) => s.questions);
      expect(qs.map((q) => q.text).sort(), p.ticker).toEqual([...p.mustGoRight, ...p.killSwitches].sort());
      for (const q of qs) expect((q.list === 'keep' ? p.mustGoRight : p.killSwitches)[q.i]).toBe(q.text);
    }
  });
  it('has nothing to ask when the research lists nothing', () => expect(checkStops({ mustGoRight: [], killSwitches: [] })).toEqual([]));
  it('searches for this company', () => {
    expect(decodeURIComponent(lookUpUrl('dealings', { ticker: 'X', name: 'A & B' }))).toContain('q=A & B X insider trades');
    expect(lookUpUrl('news', { ticker: 'X', name: 'A & B' })).toContain('A%20%26%20B');
  });
});

describe('same as last time', () => {
  const last: Answers = { keep: ['good', 'good'], rethink: ['unsure', 'bad'] };
  const results = checkStops(r)[0]!;
  it('fills only this place, never what you weren’t sure of, and never overwrites a new answer', () => {
    const blank: Answers = { keep: [null, null], rethink: [null, null] };
    expect(fillSame(results, blank, last)).toEqual({ keep: ['good', null], rethink: [null, null] });
    expect(blank.keep).toEqual([null, null]);
    const changed: Answers = { keep: ['bad', null], rethink: [null, null] };
    expect(sameAsLast(results, changed, last)).toEqual([]);
    expect(fillSame(results, changed, last)).toEqual(changed);
  });
});

describe('half-done answers', () => {
  const h = { addedAt: ago(200) };
  const keep: (StoryAnswer | null)[] = ['good', null];
  const d = { addedAt: h.addedAt, since: null, at: ago(1), keep, rethink: [null, null] };
  it('come back for the same holding', () => expect(readCheckDraft(d, h, r, now)).toEqual({ keep, rethink: [null, null] }));
  it('are dropped when they no longer fit', () => {
    expect(readCheckDraft(d, { addedAt: ago(3) }, r, now)).toBeNull(); // another stock in this slot
    expect(readCheckDraft(d, { ...h, storyCheck: { at: ago(0), keep: [], rethink: [] } }, r, now)).toBeNull(); // checked since, e.g. on a computer
    expect(readCheckDraft({ ...d, at: ago(40) }, h, r, now)).toBeNull();
    expect(readCheckDraft({ ...d, keep: ['good'] }, h, r, now)).toBeNull();
    expect(readCheckDraft({ ...d, keep: ['x', null] }, h, r, now)).toBeNull();
    expect(readCheckDraft({ ...d, keep: [null, null] }, h, r, now)).toBeNull(); // nothing answered
    for (const junk of [null, 'x', 3, {}]) expect(readCheckDraft(junk, h, r, now)).toBeNull();
  });
  it('a check-up from days ago is fixed, an older one is done again', () => {
    const c = (n: number) => ({ at: ago(n), keep: [], rethink: [] });
    expect(isFix(c(2), now)).toBe(true);
    expect(isFix(c(30), now)).toBe(false);
    expect(isFix(undefined, now)).toBe(false);
  });
});
