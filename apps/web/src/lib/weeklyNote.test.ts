import { describe, expect, it } from 'vitest';
import {
  MORNING_BODY_MAX, isLookBackDue, morningNoteFor, names, weekInput, weekIsPersonal, weeklyNote, type FollowedStock, type WeekInput,
} from '@hb/shared';

const now = new Date('2026-12-13T07:00:00Z'); // a Sunday morning
const empty: WeekInput = { answered: [], dives: [], tips: [], picks: [], lookBacks: 0 };
const ch = (day: number, addedAt: string, extra: Partial<FollowedStock['chapters'][number]> = {}) =>
  ({ day, title: `Day ${day}`, date: addedAt.slice(0, 10), addedAt, ...extra });

describe('weekInput', () => {
  it('keeps only the last 7 days and sorts dives into answered vs other', () => {
    const w = weekInput({
      now,
      followed: [
        { reportId: 'nwnd', ticker: 'NWND', asked: 'moat', chapters: [ch(1, '2026-11-20T06:00:00Z'), ch(2, '2026-12-10T06:00:00Z', { angle: 'moat' })] },
        { reportId: 'tide', ticker: 'TIDE', asked: 'bear', chapters: [ch(1, '2026-12-01T06:00:00Z'), ch(2, '2026-12-11T06:00:00Z', { angle: 'news' })] },
        { reportId: 'old', ticker: 'OLD', chapters: [ch(1, '2026-11-01T06:00:00Z'), ch(2, '2026-11-30T06:00:00Z', { angle: 'news' })] },
        { reportId: 'nwnd', ticker: 'NWND', chapters: [] }, // a duplicate from another day's feed is ignored
      ],
      tips: [
        { key: 'a', query: 'A', verdict: 'not-a-fit', answeredAt: '2026-12-12T06:00:00Z' },
        { key: 'b', query: 'B', verdict: 'researched', answeredAt: '2026-11-12T06:00:00Z' }, // older than a week
        { key: 'c', query: 'C', verdict: 'not-found' }, // still waiting
      ],
      picks: [
        { id: 'p1', ticker: 'KITS', createdAt: '2026-12-08T06:00:00Z' },
        { id: 'p2', ticker: 'CLMB', createdAt: '2026-12-12T06:00:00Z' },
        { id: 'p0', ticker: 'LGCY', createdAt: '2026-12-01T06:00:00Z' },
      ],
      lookBacks: 2,
    });
    expect(w.answered.map((s) => s.ticker)).toEqual(['NWND']);
    expect(w.dives.map((s) => s.ticker)).toEqual(['TIDE']);
    expect(w.tips.map((t) => t.key)).toEqual(['a']);
    expect(w.picks.map((p) => p.ticker)).toEqual(['CLMB', 'KITS']); // newest first
    expect(w.lookBacks).toBe(2);
    expect(weekIsPersonal(w)).toBe(true);
  });

  it('counts a chapter without addedAt from the morning after its date', () => {
    const w = weekInput({ now, followed: [{ reportId: 'x', ticker: 'X', chapters: [{ day: 2, title: 'Latest results', date: '2026-12-05' }] }] });
    expect(w.dives).toHaveLength(0); // reached people Dec 6 00:00 UTC — the window starts Dec 6 07:00
    const w2 = weekInput({ now, followed: [{ reportId: 'x', ticker: 'X', chapters: [{ day: 2, title: 'Latest results', date: '2026-12-06' }] }] });
    expect(w2.dives).toHaveLength(1);
  });
});

describe('weeklyNote', () => {
  it('is null for an empty week', () => {
    expect(weeklyNote(empty)).toBeNull();
    expect(weekIsPersonal({ ...empty, picks: [{ id: 'p', ticker: 'P' }] })).toBe(false);
  });

  it('leads with your answered question and lists the rest on one line', () => {
    const n = weeklyNote({
      ...empty,
      answered: [{ reportId: 'nwnd', ticker: 'NWND' }],
      tips: [{ key: 'z', query: 'Zephyr', name: 'Zephyr Hydrogen', verdict: 'not-a-fit' }],
      lookBacks: 3,
      picks: [{ id: 'a', ticker: 'KITS' }, { id: 'b', ticker: 'CLMB' }, { id: 'c', ticker: 'LGCY' }],
    })!;
    expect(n.kind).toBe('week');
    expect(n.tag).toBe('weekly-summary');
    expect(n.title).toBe('Your week: your question on NWND answered');
    expect(n.body).toBe('Also: a tip answer on Zephyr Hydrogen · 3 calls to look back on · 3 new picks (KITS, CLMB and 1 more).');
    expect(n.url).toBe('/#/today');
  });

  it('names several answers in the body when the title only counts them', () => {
    const n = weeklyNote({ ...empty, answered: [{ reportId: 'a', ticker: 'NWND' }, { reportId: 'b', ticker: 'TIDE' }] })!;
    expect(n.title).toBe('Your week: 2 of your questions answered');
    expect(n.body).toBe('Answers on NWND and TIDE.');
  });

  it('opens the one thing directly when it is all there is', () => {
    expect(weeklyNote({ ...empty, answered: [{ reportId: 'nwnd', ticker: 'NWND' }] })!.url).toBe('/#/report/nwnd/dives');
    expect(weeklyNote({ ...empty, tips: [{ key: 'z y', query: 'Z', verdict: 'researched' }] })!.url).toBe('/#/tips/z%20y');
    const lb = weeklyNote({ ...empty, lookBacks: 1 })!;
    expect(lb.title).toBe('Your week: 1 call to look back on');
    expect(lb.body).toBe('That’s your week — tap to read it.');
    expect(lb.url).toBe('/#/lookback');
    const picks = weeklyNote({ ...empty, picks: [{ id: 'a', ticker: 'KITS' }, { id: 'b', ticker: 'CLMB' }] })!;
    expect(picks.title).toBe('Your week: 2 new picks');
    expect(picks.url).toBe('/#/history');
  });

  it('stays short and never sounds like advice', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ reportId: `r${i}`, ticker: `TICK${i}` }));
    const n = weeklyNote({
      answered: many, dives: many,
      tips: many.map((s) => ({ key: s.reportId, query: `A very long company name number ${s.ticker}`, verdict: 'not-a-fit' as const })),
      picks: many.map((s) => ({ id: s.reportId, ticker: s.ticker })), lookBacks: 12,
    })!;
    expect(n.body.length).toBeLessThanOrEqual(MORNING_BODY_MAX);
    expect(`${n.title} ${n.body}`).not.toMatch(/\b(buy|sell|should|must|don’t miss)\b/i);
  });

  it('is what a weekly choice sends on Sunday — and nothing on other days', () => {
    const w = { ...empty, lookBacks: 2 };
    expect(morningNoteFor({}, 'weekly', 0, w)!.kind).toBe('week');
    expect(morningNoteFor({}, 'weekly', 3, w)).toBeNull();
    expect(morningNoteFor({}, 'weekly', 0, empty)).toBeNull();
  });
});

describe('names', () => {
  it('reads naturally', () => {
    expect(names([])).toBe('');
    expect(names(['A'])).toBe('A');
    expect(names(['A', 'B'])).toBe('A and B');
    expect(names(['A', 'B', 'C', 'D'])).toBe('A, B and 2 more');
  });
});

describe('isLookBackDue', () => {
  const call = { id: 'x', kind: 'added' as const, at: '2026-10-01T00:00:00Z' };
  it('follows the app’s rule: 30 days, then every 90 days for stocks you own', () => {
    expect(isLookBackDue({ ...call, at: '2026-11-20T00:00:00Z' }, undefined, now)).toBe(false);
    expect(isLookBackDue(call, undefined, now)).toBe(true);
    expect(isLookBackDue(call, { at: '2026-11-15T00:00:00Z', callAt: call.at, kind: 'added' }, now)).toBe(false);
    expect(isLookBackDue(call, { at: '2026-09-01T00:00:00Z', callAt: call.at, kind: 'added' }, now)).toBe(true);
    expect(isLookBackDue({ ...call, kind: 'passed' }, { at: '2026-09-01T00:00:00Z', callAt: call.at, kind: 'passed' }, now)).toBe(false);
  });
});
