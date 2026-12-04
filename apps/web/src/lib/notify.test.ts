import { describe, expect, it } from 'vitest';
import { localNotifyTime, notifyInstant, notifyStatus, platformOf, previewMessage } from './notify.ts';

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
    expect(previewMessage({ ticker: 'NWND', fitScore: 7.4, oneLiner: 'Route software.' }))
      .toEqual({ title: 'Today’s pick: NWND · fit 7.4/10', body: 'Route software.' });
    expect(previewMessage(null).title).toMatch(/^Today’s pick:/);
  });
});
