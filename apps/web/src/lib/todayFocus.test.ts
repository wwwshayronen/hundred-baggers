import { describe, expect, it } from 'vitest';
import { FOCUS_MAX_ROWS, FOCUS_ORDER, LEAD_WHY, alsoLabel, leadWhy, todayFocus, type FocusItem, type FocusKind } from './todayFocus.ts';

const item = (kind: FocusKind, title: string = kind): FocusItem => ({ kind, title, sub: '', icon: 'sparkle', to: { name: 'today' } });

describe('todayFocus', () => {
  it('nothing ready → no lead, no rows', () => {
    expect(todayFocus([])).toEqual({ lead: null, rest: [], hidden: 0 });
  });

  it('one thing ready leads alone', () => {
    const f = todayFocus([item('lesson')]);
    expect(f.lead?.kind).toBe('lesson');
    expect(f.rest).toEqual([]);
  });

  it('leads with what Claude did for you, then your calls, safety before money, learning last — whatever order they arrive in', () => {
    const f = todayFocus([item('practice'), item('lesson'), item('plan-make'), item('look-back'), item('tip-answer')]);
    expect(f.lead?.kind).toBe('tip-answer');
    expect(f.rest.map((i) => i.kind)).toEqual(['look-back', 'plan-make', 'lesson']);
    expect(f.hidden).toBe(1);
  });

  it('a "ready now?" check on a not-yet plan comes before making a plan', () => {
    expect(FOCUS_ORDER.indexOf('plan-recheck')).toBeLessThan(FOCUS_ORDER.indexOf('plan-make'));
    expect(todayFocus([item('plan-make'), item('plan-recheck')]).lead?.kind).toBe('plan-recheck');
  });

  it('when the lead is done or snoozed, the next one moves up', () => {
    const all = [item('tip-answer'), item('look-back'), item('lesson')];
    expect(todayFocus(all.slice(1)).lead?.kind).toBe('look-back');
    expect(todayFocus(all.slice(1)).rest.map((i) => i.kind)).toEqual(['lesson']);
  });

  it('keeps one of each kind (the first one given) and ignores unknown kinds', () => {
    const f = todayFocus([item('lesson', 'first'), item('lesson', 'second'), { ...item('lesson'), kind: 'bogus' as FocusKind }]);
    expect(f.lead?.title).toBe('first');
    expect(f.rest).toEqual([]);
  });

  it(`never lists more than ${FOCUS_MAX_ROWS} rows under the lead`, () => {
    const f = todayFocus(FOCUS_ORDER.map((k) => item(k)));
    expect(f.rest).toHaveLength(FOCUS_MAX_ROWS);
    expect(f.hidden).toBe(FOCUS_ORDER.length - 1 - FOCUS_MAX_ROWS);
  });

  it('the heading only counts when some rows wait out of sight', () => {
    expect(alsoLabel({ rest: [item('lesson')], hidden: 0 })).toBe('Also for you');
    expect(alsoLabel({ rest: [item('lesson'), item('practice'), item('plan-make')], hidden: 2 })).toBe('Also for you · 3 of 5');
  });
});

describe('todayFocus · nothing twice on Today', () => {
  const tip = { ...item('tip-answer'), sinceKey: 't-zephyr' };
  const look = { ...item('look-back'), sinceKey: 'lookback' };

  it('leaves out what "Since your last visit" is already listing, and the next one leads', () => {
    const f = todayFocus([tip, look, item('lesson')], new Set(['t-zephyr']));
    expect(f.lead?.kind).toBe('look-back');
    expect(f.rest.map((i) => i.kind)).toEqual(['lesson']);
    expect(todayFocus([tip, look, item('lesson')], new Set(['t-zephyr', 'lookback'])).lead?.kind).toBe('lesson');
  });

  it('a different tip in the strip does not hide this one; once the strip is gone it is back', () => {
    expect(todayFocus([tip], new Set(['t-other'])).lead?.kind).toBe('tip-answer');
    expect(todayFocus([tip]).lead?.kind).toBe('tip-answer');
  });

  it('items with no strip row are never left out', () => {
    expect(todayFocus([item('lesson')], new Set(['lookback', 't-zephyr'])).lead?.kind).toBe('lesson');
  });
});

describe('leadWhy', () => {
  it('says why the lead is first only when something else is waiting', () => {
    expect(leadWhy(todayFocus([item('lesson')]))).toBeNull();
    expect(leadWhy(todayFocus([]))).toBeNull();
    expect(leadWhy(todayFocus([item('practice'), item('tip-answer')]))).toBe('Claude answered a tip you asked about');
  });

  it('has a short, plain reason for every kind — never advice', () => {
    for (const k of FOCUS_ORDER) {
      expect(LEAD_WHY[k].length).toBeGreaterThan(5);
      expect(LEAD_WHY[k].length).toBeLessThanOrEqual(45);
      expect(LEAD_WHY[k]).not.toMatch(/\b(buy|sell|should|must)\b/i);
    }
  });

  it('never hurries you — the order explains itself without urgency or hype (M3 copy review)', () => {
    for (const k of FOCUS_ORDER) expect(LEAD_WHY[k]).not.toMatch(/\b(now|hurry|quick(ly)?|don.t miss|urgent|today only|before it.s too late)\b|!/i);
    expect(alsoLabel({ rest: [item('lesson')], hidden: 2 })).toBe('Also for you · 1 of 3');
  });
});
