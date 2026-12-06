import { beforeEach, describe, expect, it } from 'vitest';
import { METRIC_META } from '@hb/shared';
import { cleanProgress, EXTRA_SPOTS, findLesson, finishLesson, LESSONS, lessonAfter, lessonSteps, lessonToTakeAfter, mergeProgress, nudgeSnoozed, readProgress, resetProgressCache, sameProgress, snoozeNudge, SNOOZE_DAYS, summarize } from './course.ts';
import { findTerm } from './learn.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

describe('course content', () => {
  it('has unique ids and exactly one right answer per check', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(l.check.options.filter((o) => o.correct)).toHaveLength(1);
      expect(l.check.options.length).toBeGreaterThanOrEqual(2);
      expect(l.pages.length).toBeGreaterThan(0);
    }
  });

  it('links only to words that exist in Investing words', () => {
    for (const l of LESSONS) for (const p of l.pages) if (p.term) expect(findTerm(p.term), `${l.id} → ${p.term}`).toBeDefined();
  });

  it('figures have one symbol between each pair of numbers', () => {
    for (const l of LESSONS) for (const p of l.pages) if (p.figure) expect(p.figure.ops).toHaveLength(p.figure.items.length - 1);
  });

  it('"Try it" points only at things the app marks (metric keys, engines, road)', () => {
    const spots = new Set<string>([...Object.keys(METRIC_META), ...EXTRA_SPOTS]);
    for (const l of LESSONS) {
      const p = l.tryIt.place;
      if ('focus' in p) for (const f of p.focus ?? []) expect(spots.has(f), `${l.id} → ${f}`).toBe(true);
    }
  });

  it('the price-tag maths holds: 3× more profit at a third of the price tag is flat; −50% needs +100%', () => {
    expect(3 * (20 / 60)).toBeCloseTo(1);
    expect(0.5 * 2).toBe(1);
    expect(1 - 100 / 150).toBeCloseTo(1 / 3);
  });

  it('the compounding claim holds: 26% a year for 20 years is about 100×', () => {
    expect(1.26 ** 20).toBeGreaterThan(95);
    expect(1.26 ** 20).toBeLessThan(110);
  });
});

describe('course progress', () => {
  beforeEach(() => { mem.clear(); resetProgressCache(); });

  it('starts at the first lesson', () => {
    const s = summarize(readProgress());
    expect(s.done).toBe(0);
    expect(s.next?.id).toBe(LESSONS[0]!.id);
    expect(s.minutesLeft).toBe(LESSONS.reduce((n, l) => n + l.minutes, 0));
    expect(s.states[LESSONS[1]!.id]).toBe('later');
  });

  it('saves a finished lesson and moves "next" on', () => {
    finishLesson(LESSONS[0]!.id, true, 100);
    resetProgressCache();
    const s = summarize(readProgress());
    expect(s.done).toBe(1);
    expect(s.states[LESSONS[0]!.id]).toBe('done');
    expect(s.next?.id).toBe(LESSONS[1]!.id);
  });

  it('"next" is the first lesson not done, even when taken out of order', () => {
    finishLesson(LESSONS[1]!.id, false, 100);
    expect(summarize(readProgress()).next?.id).toBe(LESSONS[0]!.id);
  });

  it('a retake keeps the first finish date and first-try result', () => {
    finishLesson(LESSONS[0]!.id, false, 100);
    finishLesson(LESSONS[0]!.id, true, 200);
    expect(readProgress()[LESSONS[0]!.id]).toEqual({ doneAt: 100, firstTry: false });
  });

  it('ignores unknown lessons and broken storage', () => {
    finishLesson('nope', true);
    expect(readProgress()).toEqual({});
    mem.set('hb.course', '[1,2]');
    resetProgressCache();
    expect(readProgress()).toEqual({});
  });

  it('is finished when every lesson is done', () => {
    LESSONS.forEach((l) => finishLesson(l.id, true));
    const s = summarize(readProgress());
    expect(s.next).toBeUndefined();
    expect(s.done).toBe(LESSONS.length);
    expect(s.minutesLeft).toBe(0);
  });
});

describe('lesson helpers', () => {
  it('finds lessons and the one after', () => {
    expect(findLesson(LESSONS[0]!.id)).toBe(LESSONS[0]);
    expect(findLesson(undefined)).toBeUndefined();
    expect(lessonAfter(LESSONS[0]!.id)).toBe(LESSONS[1]);
    expect(lessonAfter(LESSONS[LESSONS.length - 1]!.id)).toBeUndefined();
  });

  it('counts reading pages + check + done', () => {
    expect(lessonSteps(LESSONS[0]!)).toBe(LESSONS[0]!.pages.length + 2);
  });
});

describe('course progress across devices', () => {
  beforeEach(() => { mem.clear(); resetProgressCache(); });
  const [a, b, c] = LESSONS.map((l) => l.id) as [string, string, string];

  it('merging keeps every lesson done anywhere, and the earlier finish wins', () => {
    const phone = { [a]: { doneAt: 300, firstTry: false }, [b]: { doneAt: 100, firstTry: true } };
    const laptop = { [a]: { doneAt: 200, firstTry: true }, [c]: { doneAt: 400, firstTry: false } };
    expect(mergeProgress(phone, laptop)).toEqual({
      [a]: { doneAt: 200, firstTry: true }, [b]: { doneAt: 100, firstTry: true }, [c]: { doneAt: 400, firstTry: false },
    });
    expect(mergeProgress(phone, laptop)).toEqual(mergeProgress(laptop, phone));
    expect(sameProgress(mergeProgress(phone, {}), phone)).toBe(true);
  });

  it('drops unknown lessons and malformed results from the account or old storage', () => {
    expect(cleanProgress({ [a]: { doneAt: 5, firstTry: true }, gone: { doneAt: 5 }, [b]: { doneAt: 'x' }, [c]: null })).toEqual({ [a]: { doneAt: 5, firstTry: true } });
    expect(cleanProgress([1, 2])).toEqual({});
    expect(cleanProgress(null)).toEqual({});
  });

  it('"Not now" hides the Today card for a few days, then it comes back', () => {
    expect(nudgeSnoozed(1000)).toBe(false);
    snoozeNudge(1000);
    expect(nudgeSnoozed(1000 + 86_400_000)).toBe(true);
    expect(nudgeSnoozed(1000 + SNOOZE_DAYS * 86_400_000 + 1)).toBe(false);
  });
});

describe('what to take after a lesson', () => {
  const done = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { doneAt: 1, firstTry: true }]));
  it('goes on in course order when the next lesson is still to do', () => {
    expect(lessonToTakeAfter('what-is-a-100-bagger', done(['what-is-a-100-bagger']))?.id).toBe('two-engines');
  });
  it('skips lessons already done and goes back to the first one left', () => {
    const p = done(['two-engines', 'real-money', 'owners-and-survival', 'price-you-pay', 'holding-and-selling']);
    expect(lessonToTakeAfter('price-you-pay', p)?.id).toBe('what-is-a-100-bagger');
  });
  it('has nothing left once every lesson is done', () => {
    expect(lessonToTakeAfter('holding-and-selling', done(LESSONS.map((l) => l.id)))).toBeUndefined();
  });
});

describe('figures read correctly', () => {
  it('only uses symbols a screen reader can say', () => {
    for (const l of LESSONS) for (const p of l.pages) {
      if (!p.figure) continue;
      expect(p.figure.ops.length).toBe(p.figure.items.length - 1);
      for (const op of p.figure.ops) expect(['→', '×', '=', 'vs', 'for']).toContain(op);
    }
  });
});
