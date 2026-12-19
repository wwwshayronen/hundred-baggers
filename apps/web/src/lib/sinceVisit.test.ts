import { describe, expect, it } from 'vitest';
import type { WeekInput } from '@hb/shared';
import { weekFromApp } from './notify.ts';
import {
  SINCE_MAX_DAYS, cleanMark, markSeen, newlyDue, recordVisit, sinceLine, sinceRows, sinceStart, visibleRows, whenText,
} from './sinceVisit.ts';

const now = new Date('2026-12-15T09:10:00');
const ago = (h: number) => new Date(now.getTime() - h * 36e5).toISOString();
const empty: WeekInput = { answered: [], dives: [], tips: [], picks: [], lookBacks: 0 };

describe('visit mark', () => {
  it('first visit has nothing to compare; a later visit starts from the one before', () => {
    const first = recordVisit(null, now);
    expect(first).toEqual({ last: now.toISOString() });
    expect(sinceStart(first, now)).toBeNull();
    const later = new Date(now.getTime() + 2 * 864e5);
    const second = recordVisit(first, later);
    expect(second).toEqual({ last: later.toISOString(), prev: now.toISOString() });
    expect(sinceStart(second, later)).toEqual({ start: now, capped: false });
  });

  it('coming back within 30 minutes is the same visit, so the strip stays put', () => {
    const m = { last: ago(0.2), prev: ago(48) };
    expect(recordVisit(m, now)).toEqual({ last: now.toISOString(), prev: ago(48) });
    expect(recordVisit({ last: ago(1), prev: ago(48) }, now).prev).toBe(ago(1));
  });

  it('never looks back more than 30 days, and says so', () => {
    const s = sinceStart({ last: ago(1), prev: ago(24 * 90) }, now)!;
    expect(s.capped).toBe(true);
    expect(now.getTime() - s.start.getTime()).toBe(SINCE_MAX_DAYS * 864e5);
    expect(sinceLine(s, now)).toMatch(/last 30 days/);
  });

  it('mark as seen empties the window; broken stored values count as no visit', () => {
    const s = sinceStart(markSeen(now), now)!;
    expect(s.start.getTime()).toBe(now.getTime());
    expect(cleanMark('x')).toBeNull();
    expect(cleanMark({ last: 'nope' })).toBeNull();
    expect(cleanMark({ last: ago(1), prev: 5 })).toEqual({ last: ago(1) });
  });
});

describe('whenText', () => {
  it('speaks in days the viewer knows', () => {
    expect(whenText(new Date('2026-12-15T07:00:00'), now)).toBe('earlier today');
    expect(whenText(new Date('2026-12-14T22:00:00'), now)).toBe('yesterday');
    expect(whenText(new Date('2026-12-11T10:00:00'), now)).toBe('on Friday');
    expect(whenText(new Date('2026-12-05T10:00:00'), now)).toBe('a week ago');
    expect(whenText(new Date('2026-11-20T10:00:00'), now)).toBe('3 weeks ago');
  });
});

describe('sinceRows', () => {
  const w: WeekInput = {
    answered: [{ reportId: 'nwnd', ticker: 'NWND' }],
    tips: [{ key: 'z', query: 'zephyr', name: 'Zephyr Hydrogen', verdict: 'not-a-fit' }],
    lookBacks: 2,
    dives: [{ reportId: 'tide', ticker: 'TIDE' }, { reportId: 'kora', ticker: 'KORA' }],
    picks: [{ id: 'today', ticker: 'CLMB' }, { id: 'p1', ticker: 'KITS' }],
  };

  it('puts your question and your tip first, then look-backs, dives and earlier picks', () => {
    const rows = sinceRows(w, 'today');
    expect(rows.map((r) => r.key)).toEqual(['q-nwnd', 't-z', 'lookback', 'dives', 'picks']);
    expect(rows[0]).toMatchObject({ title: 'Your question on NWND was answered', yours: true, to: { name: 'report', id: 'nwnd', tab: 'dives' } });
    expect(rows[1]).toMatchObject({ title: 'Claude looked into Zephyr Hydrogen', sub: 'Your tip · Not a fit', to: { name: 'tips', key: 'z' } });
    expect(rows[2]!.title).toBe('2 calls ready to look back on');
    expect(rows[3]!.title).toBe('New deep dives on TIDE and KORA');
    expect(rows[4]).toMatchObject({ title: 'An earlier pick: KITS', to: { name: 'report', id: 'p1' } });
  });

  it("leaves out today's pick (it's right below) and is empty when nothing is new", () => {
    expect(sinceRows({ ...empty, picks: [{ id: 'today', ticker: 'CLMB' }] }, 'today')).toEqual([]);
    expect(sinceRows(empty)).toEqual([]);
    const many = sinceRows({ ...empty, picks: [{ id: 'a', ticker: 'A' }, { id: 'b', ticker: 'B' }, { id: 'c', ticker: 'C' }] });
    expect(many[0]).toMatchObject({ title: '3 earlier picks: A, B and 1 more', to: { name: 'history' } });
  });

  it('never reads as advice', () => {
    const text = sinceRows(w).map((r) => `${r.title} ${r.sub}`).join(' ').toLowerCase();
    expect(text).not.toMatch(/\b(buy|sell|should|must|hurry|don.t miss)\b/);
  });

  it('shows up to 5 rows and keeps the rest behind "Show n more"', () => {
    const rows = sinceRows({ ...w, answered: [...w.answered, { reportId: 'x', ticker: 'X' }] }, 'today');
    expect(rows).toHaveLength(6);
    expect(visibleRows(rows)).toMatchObject({ more: 2 });
    expect(visibleRows(rows).shown).toHaveLength(4);
    expect(visibleRows(rows.slice(0, 5)).more).toBe(0);
  });
});

describe('the window', () => {
  it('counts only look-backs that became due after your last visit', () => {
    const start = new Date(now.getTime() - 3 * 864e5);
    const due = [{ at: ago(24 * 31) }, { at: ago(24 * 40) }];
    expect(newlyDue(due, start)).toBe(1);
  });

  it('uses the same sorting as the Sunday note, from your last visit', () => {
    const w = weekFromApp({
      now,
      since: new Date(ago(48)),
      reports: [{ id: 'old', ticker: 'OLD', createdAt: ago(72) }, { id: 'new', ticker: 'NEW', createdAt: ago(20) }],
      tips: [{ key: 'k', query: 'acme', answeredAt: ago(5), answer: { verdict: 'not-found' } as never }],
    });
    expect(w.picks.map((p) => p.ticker)).toEqual(['NEW']);
    expect(w.tips.map((t) => t.key)).toEqual(['k']);
  });
});
