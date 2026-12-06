import { describe, expect, it } from 'vitest';
import { LESSONS } from './course.ts';
import {
  SELL_REASONS, addKept, findReason, keptList, keptSummary, lastKeptLine, lastStory, sellGuide, sellSteps, soldLine, soldNote, soldReasonText, soldRecord, soldShort, type SellContext,
} from './sellCheck.ts';

const DAY = 864e5;
const now = Date.parse('2026-12-06T12:00:00Z');
const ago = (d: number) => new Date(now - d * DAY).toISOString();
const base: SellContext = { reportId: 'd4', addedAt: ago(180), keepLen: 2, rethinkLen: 1 };

describe('sell check', () => {
  it('lists every reason once, with plain labels', () => {
    const ids = SELL_REASONS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(findReason('price-drop')?.label).toBe('The price dropped a lot');
    expect(findReason(null)).toBeNull();
  });

  it('leans toward holding on price moves and toward selling on a broken story or a money need', () => {
    expect(sellGuide('price-drop', base, now).leaning).toBe('hold');
    expect(sellGuide('big-gain', base, now).leaning).toBe('hold');
    expect(sellGuide('story-broke', base, now).leaning).toBe('sell-ok');
    expect(sellGuide('need-money', base, now).leaning).toBe('sell-ok');
    expect(sellGuide('better-idea', base, now).leaning).toBe('depends');
  });

  it('never uses advice words like "you should"', () => {
    for (const r of SELL_REASONS) {
      const g = sellGuide(r.id, base, now);
      expect([g.title, g.body, ...g.questions].join(' ')).not.toMatch(/you should|buy now|sell now/i);
    }
  });

  it('points to the story check when the holding was never checked', () => {
    const g = sellGuide('price-drop', base, now);
    expect(g.offerStoryCheck).toBe(true);
    expect(g.storyLine?.tone).toBe('none');
  });

  it('quotes the last check-up when it lines up with the research', () => {
    const good = { ...base, storyCheck: { at: ago(10), keep: ['good', 'good'], rethink: ['good'] } } as SellContext;
    expect(sellGuide('price-drop', good, now).storyLine).toMatchObject({ tone: 'good' });
    const broken = { ...base, storyCheck: { at: ago(10), keep: ['good', 'bad'], rethink: ['good'] } } as SellContext;
    expect(sellGuide('unsure', broken, now).storyLine?.tone).toBe('bad');
    const old = { ...base, storyCheck: { at: ago(120), keep: ['good', 'good'], rethink: ['good'] } } as SellContext;
    expect(sellGuide('price-drop', old, now).storyLine?.text).toMatch(/while ago/);
  });

  it('ignores a check-up that no longer matches the research lists', () => {
    const changed = { ...base, storyCheck: { at: ago(10), keep: ['good'], rethink: [] } } as SellContext;
    expect(lastStory(changed)).toBeNull();
    expect(sellGuide('price-drop', changed, now).storyLine).toMatchObject({ tone: 'none', text: expect.stringMatching(/last checked the story on/) });
  });

  it('links only to places that exist', () => {
    const lessonIds = LESSONS.map((l) => l.id);
    for (const r of SELL_REASONS) {
      for (const l of sellGuide(r.id, base, now).links) {
        if (l.to.name === 'lesson') expect(lessonIds).toContain(l.to.id);
        if (l.to.name === 'compare' || l.to.name === 'report') expect(l.to.name === 'compare' ? l.to.a : l.to.id).toBe('d4');
      }
    }
  });

  it('skips the thinking step for a mistake', () => {
    expect(sellSteps('mistake')).toEqual(['why', 'decide']);
    expect(sellSteps('price-drop')).toEqual(['why', 'think', 'decide']);
    expect(sellSteps(null)).toHaveLength(3);
  });

  it('writes a short "why I sold" note for the watchlist', () => {
    expect(soldNote('price-drop', '')).toBe('Sold — the price dropped a lot.');
    expect(soldNote('story-broke', '  Lost  their biggest customer ')).toBe('Sold — something about the company changed. Lost their biggest customer');
    expect(soldNote('mistake', '')).toBe('Removed — added by mistake.');
    expect(soldNote('unsure', 'x'.repeat(400)).length).toBe(300);
  });
});

describe('remembering the call', () => {
  it('keeps the newest ten "kept it" moments, oldest first, and never counts a mistake', () => {
    let list = addKept(undefined, { at: ago(5), reason: 'price-drop' });
    list = addKept(list, { at: ago(9), reason: 'unsure' });
    expect(list.map((k) => k.reason)).toEqual(['unsure', 'price-drop']);
    expect(addKept(list, { at: ago(1), reason: 'mistake' })).toHaveLength(2);
    for (let i = 0; i < 12; i++) list = addKept(list, { at: ago(4 - i * 0.01), reason: 'big-gain' });
    expect(list).toHaveLength(10);
    expect(list[list.length - 1]!.at).toBe(ago(4 - 11 * 0.01));
  });

  it('describes kept moments newest first, in plain words', () => {
    const kept = [{ at: ago(23), reason: 'price-drop' }, { at: ago(0.2), reason: 'unsure' }];
    expect(keptList(kept, now)).toEqual([
      { when: 'Today', text: 'I’m just not sure about it anymore' },
      { when: `${new Date(ago(23)).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}`, text: 'The price dropped a lot' },
    ]);
    expect(keptList([{ at: ago(2), reason: 'something-new' }], now)[0]!.text).toBe('Thought about selling');
    expect(keptSummary(undefined)).toBeNull();
    expect(keptSummary([{ at: ago(3), reason: 'unsure' }])).toBe('You thought about selling once and kept it.');
    expect(keptSummary(kept)).toMatch(/^You thought about selling twice and kept it each time\. Holding through drops/);
  });

  it('reminds you of the last time you were here', () => {
    expect(lastKeptLine([], now)).toBeNull();
    expect(lastKeptLine([{ at: ago(40), reason: 'big-gain' }, { at: ago(1), reason: 'price-drop' }], now))
      .toBe('You were here yesterday too (the price dropped a lot) and kept it.');
  });

  it('reads a sold note without repeating "Sold"', () => {
    expect(soldReasonText('Sold — the price dropped a lot. Panic')).toBe('The price dropped a lot. Panic');
    expect(soldReasonText('Too pricey')).toBe('Too pricey');
  });

  it('records a sell with how long you held it — but not a mistake', () => {
    expect(soldRecord('mistake', ago(10), now)).toBeNull();
    const s = soldRecord('story-broke', ago(160), now)!;
    expect(s).toEqual({ at: new Date(now).toISOString(), addedAt: ago(160), reason: 'story-broke' });
    expect(soldShort(s)).toBe('Sold after 5 months');
    expect(soldLine(s, now)).toBe('You sold it today, after 5 months');
    expect(soldLine({ ...s, at: ago(30), addedAt: ago(30) }, now)).toMatch(/^You sold it on .+, the same day you bought it$/);
    expect(soldShort({ ...s, addedAt: s.at })).toBe('Sold the day you bought it');
  });
});
