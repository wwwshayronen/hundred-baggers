import { describe, expect, it } from 'vitest';
import { LESSONS } from './course.ts';
import { SELL_REASONS, findReason, lastStory, sellGuide, sellSteps, soldNote, type SellContext } from './sellCheck.ts';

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
