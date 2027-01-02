import { describe, expect, it } from 'vitest';
import { localNotifyTime, notifyInstant, notifyStatus, platformOf, previewMessage, weekFromApp, whenLine } from './notify.ts';

describe('morning notification help', () => {
  it('finds 9:00 Israel time in winter and summer', () => {
    // Winter: Israel is UTC+2 → 07:00 UTC. Summer: UTC+3 → 06:00 UTC.
    expect(notifyInstant(new Date('2026-12-04T03:00:00Z')).toISOString()).toBe('2026-12-04T07:00:00.000Z');
    expect(notifyInstant(new Date('2026-07-10T21:30:00Z')).toISOString()).toBe('2026-07-11T06:00:00.000Z');
  });

  it('needs no conversion in Israel', () => {
    const t = localNotifyTime(new Date('2026-12-04T03:00:00Z'), 'Asia/Jerusalem');
    expect(t.same).toBe(true);
    expect(t.time).toBe('9:00');
    expect(t.line).toMatch(/Every morning at 9:00/);
  });

  it('converts to the user’s own clock, including the evening before', () => {
    const london = localNotifyTime(new Date('2026-12-04T03:00:00Z'), 'Europe/London');
    expect(london).toMatchObject({ time: '7:00', dayShift: 0, same: false });
    expect(london.line).toBe('Every day at 9:00 Israel time — that’s 7:00 where you are.');

    const la = localNotifyTime(new Date('2026-12-04T03:00:00Z'), 'America/Los_Angeles');
    expect(la).toMatchObject({ time: '23:00', dayShift: -1 });
    expect(la.line).toMatch(/23:00 the evening before/);

    const tokyo = localNotifyTime(new Date('2026-12-04T03:00:00Z'), 'Asia/Tokyo');
    expect(tokyo).toMatchObject({ time: '16:00', dayShift: 0 });
  });

  it('detects the platform for the right fix-it steps', () => {
    expect(platformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('ios');
    expect(platformOf('Mozilla/5.0 (Macintosh)', 5, 'MacIntel')).toBe('ios');
    expect(platformOf('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('android');
    expect(platformOf('Mozilla/5.0 (Windows NT 10.0)')).toBe('desktop');
  });

  it('gives steps only when there is something to fix by hand', () => {
    expect(notifyStatus('on', 'ios', true)).toMatchObject({ tone: 'good', steps: [] });
    expect(notifyStatus('off', 'android', true).steps).toEqual([]);
    expect(notifyStatus('off', 'android', false).text).toMatch(/Sign in/);
    const blockedIos = notifyStatus('denied', 'ios', true);
    expect(blockedIos.tone).toBe('bad');
    expect(blockedIos.steps[0]).toMatch(/Settings app/);
    expect(notifyStatus('denied', 'desktop', true).steps.join(' ')).toMatch(/Allow/);
    expect(notifyStatus('needs-install', 'ios', false).steps[1]).toMatch(/Add to Home Screen/);
    expect(notifyStatus('unsupported', 'ios', true).text).toMatch(/16\.4/);
  });

  it('previews the same words the server sends', () => {
    const pick = { id: 'n', ticker: 'NWND', fitScore: 7.4, oneLiner: 'Route software.' };
    expect(previewMessage({ report: pick, deepDives: [] }))
      .toEqual({ title: 'Today’s pick: NWND · fit 7.4/10', body: 'Route software.', kind: 'pick' });
    expect(previewMessage(null).kind).toBe('example');
  });

  it('previews your own note first: an answered question, then an unread tip answer', () => {
    const pick = { id: 'k', ticker: 'KITS', fitScore: 7, oneLiner: 'Glasses.' };
    const dive = {
      id: 'nwnd', ticker: 'NWND', question: 'moat' as const,
      chapters: [
        { day: 1, date: '2026-12-01', title: 'Pick', body: '', findings: [], scoreChange: 0 },
        { day: 2, date: '2026-12-02', title: 'Moat', body: '', findings: [], scoreChange: 0, angle: 'moat' as const, answer: 'Hard to copy.' },
      ],
    };
    const tip = { key: 'acme', query: 'Acme', answer: { verdict: 'not-a-fit' as const, answer: 'No.', name: 'Acme Co', date: '2026-12-02' } };
    const q = previewMessage({ report: pick, deepDives: [dive] }, [tip]);
    expect(q.title).toBe('Claude answered your question on NWND');
    expect(q.body).toContain('Also: a tip answer on Acme Co.');
    expect(q.body).not.toContain('KITS'); // no new pick while you're researching a stock — like the server
    expect(previewMessage({ report: pick, deepDives: [] }, [tip]).kind).toBe('tip');
    expect(previewMessage({ report: pick, deepDives: [] }, [{ ...tip, seenAt: '2026-12-02T10:00:00Z' }]).kind).toBe('pick');
  });

  it('previews your choice: only what’s yours stays quiet on a pick-only morning, weekly waits for Sunday', () => {
    const pick = { id: 'k', ticker: 'KITS', fitScore: 7, oneLiner: 'Glasses.' };
    const tip = { key: 'acme', query: 'Acme', answer: { verdict: 'not-a-fit' as const, answer: 'No.', name: 'Acme Co', date: '2026-12-02' } };
    const quiet = previewMessage({ report: pick, deepDives: [] }, [], 'mine', 1);
    expect(quiet.kind).toBe('example');
    expect(quiet.quiet).toMatch(/Only today’s pick \(KITS\) is new, so no notification/);
    expect(previewMessage(null, [], 'mine', 1).quiet).toMatch(/Nothing of yours is new/);
    const yours = previewMessage({ report: pick, deepDives: [] }, [tip], 'mine', 1);
    expect(yours.kind).toBe('tip');
    expect(yours.quiet).toBeUndefined();
    expect(yours.body).toContain('today’s pick, KITS'); // the pick may still ride along
    const week = weekFromApp({
      tips: [{ ...tip, answeredAt: '2026-12-12T06:00:00Z' }],
      reports: [{ id: 'k', ticker: 'KITS', createdAt: '2026-12-13T06:00:00Z' }],
      now: new Date('2026-12-14T08:00:00Z'),
    });
    const midweek = previewMessage({ report: pick, deepDives: [] }, [tip], 'weekly', 3, week);
    expect(midweek.kind).toBe('week');
    expect(midweek.title).toBe('Your week: Claude looked into Acme Co');
    expect(midweek.quiet).toMatch(/one note a week.*Sunday’s would say/);
    const sunday = previewMessage({ report: pick, deepDives: [] }, [tip], 'weekly', 0, week);
    expect(sunday.quiet).toBeUndefined();
    expect(sunday.body).toBe('Also: a new pick, KITS.');
    const empty = previewMessage(null, [], 'weekly', 0, weekFromApp({}));
    expect(empty.kind).toBe('example');
    expect(empty.quiet).toMatch(/Nothing new this week/);
    expect(previewMessage(null, [], 'weekly', 2).quiet).toMatch(/Sunday at 9:00 when there’s something new/);
  });

  it('says Sundays for a weekly choice', () => {
    const same = { time: '9:00', dayShift: 0, same: true, line: 'Every morning at 9:00, when the day’s research is ready.' };
    expect(whenLine(same, 'all')).toBe(same.line);
    expect(whenLine(same, 'weekly')).toBe('Sundays at 9:00, with your week.');
    const ny = { time: '2:00', dayShift: 0, same: false, line: 'Every day at 9:00 Israel time — that’s 2:00 where you are.' };
    expect(whenLine(ny, 'weekly')).toBe('Sundays at 9:00 Israel time — that’s 2:00 where you are.');
    const la = { time: '23:00', dayShift: -1, same: false, line: 'Every day at 9:00 Israel time — that’s 23:00 the evening before where you are.' };
    expect(whenLine(la, 'weekly')).toBe('Sundays at 9:00 Israel time — that’s 23:00 on Saturday evening where you are.');
  });
});
