import { describe, expect, it } from 'vitest';
import { dayName, todayState, type DayInput } from './todayState.ts';
import type { WeekInput } from '@hb/shared';
import { sinceRows } from './sinceVisit.ts';

const TZ = 'Asia/Jerusalem';
const at = (iso: string) => new Date(iso); // December: Israel is UTC+2
const base: DayInput = { hasPick: true, date: '2026-12-23', diveIds: [], deepDives: [] };
const nwnd = { id: 'n', ticker: 'NWND', status: 'researching' as const };
const tide = { id: 't', ticker: 'TIDE', status: 'researching' as const };

describe('todayState', () => {
  it('ordinary day: today’s pick, nothing to explain', () => {
    expect(todayState(base, at('2026-12-23T08:00Z'), TZ)).toMatchObject({ lead: 'pick', heading: 'Today’s pick', note: null, fresh: true, next: 'tomorrow at 9:00' });
  });

  it('before 9:00 the last pick is called yesterday’s, and it says when the next comes', () => {
    const s = todayState({ ...base, date: '2026-12-22' }, at('2026-12-23T04:51Z'), TZ);
    expect(s).toMatchObject({ heading: 'Yesterday’s pick', note: 'The next research arrives at 9:00.', fresh: false });
  });

  it('research already here before 9:00 points at tomorrow, not at 9:00 today', () => {
    expect(todayState(base, at('2026-12-23T05:30Z'), TZ).next).toBe('tomorrow at 9:00');
  });

  it('late research: no time is promised, and older picks are named by day or date', () => {
    const s = todayState({ ...base, date: '2026-12-20' }, at('2026-12-23T10:00Z'), TZ);
    expect(s.heading).toBe('Sunday’s pick');
    expect(s.note).toMatch(/No new research yet today/);
    expect(todayState({ ...base, date: '2026-12-04' }, at('2026-12-23T10:00Z'), TZ).heading).toBe('Pick from Dec 4');
  });

  it('deep-dive day: leads with the dive and says why there is no new pick', () => {
    const s = todayState({ hasPick: false, date: '2026-12-23', diveIds: ['n'], deepDives: [nwnd] }, at('2026-12-23T08:00Z'), TZ);
    expect(s).toMatchObject({ lead: 'dives', heading: 'Today’s deep dive', leadIds: ['n'] });
    expect(s.note).toBe('New picks are paused while Claude digs into NWND. They come back once you decide.');
  });

  it('deciding on a deep-dive day keeps the dive and says picks are back', () => {
    const s = todayState({ hasPick: false, date: '2026-12-23', diveIds: ['n'], deepDives: [{ ...nwnd, status: 'watchlist' }] }, at('2026-12-23T08:00Z'), TZ);
    expect(s).toMatchObject({ lead: 'dives', note: 'You’ve made your call, so new picks are back tomorrow at 9:00.' });
  });

  it('a pick day while another stock is being researched: says new picks are paused, and why', () => {
    const d = { ...base, pickId: 'p', deepDives: [tide] };
    expect(todayState(d, at('2026-12-23T08:00Z'), TZ).note).toBe('This is the last new pick for now: Claude is digging into TIDE. New picks come back once you decide.');
    const old = todayState({ ...d, date: '2026-12-22' }, at('2026-12-23T04:51Z'), TZ);
    expect(old.note).toBe('The next research arrives at 9:00. New picks are paused while Claude digs into TIDE. They come back once you decide.');
  });

  it('researching today’s own pick: Your call under it says so, not the top of the page too', () => {
    expect(todayState({ ...base, pickId: 'n', deepDives: [nwnd] }, at('2026-12-23T08:00Z'), TZ).note).toBeNull();
    expect(todayState({ ...base, pickId: 'n', deepDives: [nwnd, tide] }, at('2026-12-23T08:00Z'), TZ).note).toMatch(/NWND and TIDE/);
  });

  it('two dives: plural, and only the ones still being researched pause new picks', () => {
    const d = { hasPick: false, date: '2026-12-22', diveIds: ['n', 't'], deepDives: [{ ...nwnd, status: 'passed' as const }, tide] };
    const s = todayState(d, at('2026-12-23T10:00Z'), TZ);
    expect(s.heading).toBe('Yesterday’s deep dives');
    expect(s.note).toMatch(/^No new research yet today.*digs into TIDE\./);
  });

  it('only a brand-new account waits for its first research', () => {
    const empty = { hasPick: false, date: null, diveIds: [], deepDives: [] };
    expect(todayState(empty, at('2026-12-23T04:00Z'), TZ)).toMatchObject({ lead: 'first', next: 'at 9:00' });
    expect(todayState(empty, at('2026-12-23T12:00Z'), TZ).next).toBe('tomorrow at 9:00');
    expect(todayState({ ...empty, date: '2026-12-23' }, at('2026-12-23T12:00Z'), TZ).lead).toBe('none');
  });

  it('uses the viewer’s own day and clock', () => {
    // New York, 8 pm on the 22nd: the 22nd's pick is still today's; the next lands at 2:00 their time.
    const ny = todayState({ ...base, date: '2026-12-22' }, at('2026-12-23T01:00Z'), 'America/New_York');
    expect(ny).toMatchObject({ heading: 'Today’s pick', note: null, next: 'tomorrow at 2:00' });
    // Tokyo, 10 am on the 23rd: Israel hasn't reached 9:00, so it isn't late.
    const tokyo = todayState({ ...base, date: '2026-12-22' }, at('2026-12-23T01:00Z'), 'Asia/Tokyo');
    expect(tokyo).toMatchObject({ heading: 'Yesterday’s pick', note: 'The next research arrives at 16:00.' });
  });

  it('names days in plain words', () => {
    expect(['2026-12-24', '2026-12-23', '2026-12-22', '2026-12-17', '2026-12-16'].map((d) => dayName(d, '2026-12-23')))
      .toEqual(['today', 'today', 'yesterday', 'Thursday', 'Dec 16']);
  });
});

describe('sinceRows on a deep-dive day', () => {
  it('leaves out the stock that leads Today, and keeps the rest', () => {
    const w: WeekInput = {
      answered: [{ reportId: 'n', ticker: 'NWND' }], tips: [], lookBacks: 0,
      dives: [{ reportId: 'n', ticker: 'NWND' }, { reportId: 't', ticker: 'TIDE' }],
      picks: [{ id: 'n', ticker: 'NWND' }, { id: 'a', ticker: 'ALPN' }],
    };
    expect(sinceRows(w, undefined, ['n']).map((r) => r.title)).toEqual(['A new deep dive on TIDE', 'An earlier pick: ALPN']);
  });
});
