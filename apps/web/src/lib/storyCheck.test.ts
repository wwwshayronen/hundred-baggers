import { describe, expect, it } from 'vitest';
import { demoPortfolio } from '../api/demoData.ts';
import { portfolioHealth } from './portfolioHealth.ts';
import { CHECK_EVERY_DAYS, checkTiming, dueHoldings, inWords, startingAnswers, verdict } from './storyCheck.ts';

const DAY = 864e5;
const now = Date.parse('2026-12-02T12:00:00Z');
const ago = (d: number) => new Date(now - d * DAY).toISOString();

describe('story check-ups', () => {
  it('is due 90 days after buying when never checked', () => {
    expect(checkTiming({ addedAt: ago(30) }, now)).toEqual({ due: false, lastAt: null, dueInDays: 60 });
    expect(checkTiming({ addedAt: ago(CHECK_EVERY_DAYS) }, now).due).toBe(true);
  });

  it('counts from the last check once there is one', () => {
    const t = checkTiming({ addedAt: ago(400), storyCheck: { at: ago(10), keep: [], rethink: [] } }, now);
    expect(t.due).toBe(false);
    expect(t.dueInDays).toBe(80);
    expect(t.lastAt).toBe(ago(10));
  });

  it('describes the wait in plain words', () => {
    expect(inWords(0)).toBe('now');
    expect(inWords(1)).toBe('tomorrow');
    expect(inWords(9)).toBe('in 9 days');
    expect(inWords(21)).toBe('in 3 weeks');
    expect(inWords(80)).toBe('in 3 months');
  });

  it('adds up the answers without ever saying "sell"', () => {
    expect(verdict({ keep: [], rethink: [] })).toBeNull();
    expect(verdict({ keep: ['good', 'good'], rethink: ['good'] })!.tone).toBe('good');
    const unsure = verdict({ keep: ['good', 'unsure'], rethink: ['unsure'] })!;
    expect(unsure.tone).toBe('ok');
    expect(unsure.title).toBe('Story mostly holds — 2 things to find out');
    const broken = verdict({ keep: ['bad', 'unsure'], rethink: ['good'] })!;
    expect(broken.tone).toBe('bad');
    expect(broken.title).toBe('1 part of the story has broken');
    for (const v of [unsure, broken]) expect(v.title.toLowerCase()).not.toContain('sell');
  });

  it('reuses saved answers only when the research lists still line up', () => {
    const check = { at: ago(5), keep: ['good', 'bad'] as const, rethink: ['unsure'] as const };
    expect(startingAnswers({ ...check, keep: [...check.keep], rethink: [...check.rethink] }, 2, 1)).toEqual({ keep: ['good', 'bad'], rethink: ['unsure'] });
    expect(startingAnswers({ ...check, keep: [...check.keep], rethink: [...check.rethink] }, 3, 1).keep).toEqual([null, null, null]);
    expect(startingAnswers(undefined, 1, 2)).toEqual({ keep: [null], rethink: [null, null] });
  });

  it('lists due holdings longest-waiting first', () => {
    const hs = [
      { ticker: 'A', addedAt: ago(100) },
      { ticker: 'B', addedAt: ago(300), storyCheck: { at: ago(120), keep: [], rethink: [] } },
      { ticker: 'C', addedAt: ago(300), storyCheck: { at: ago(20), keep: [], rethink: [] } },
    ];
    expect(dueHoldings(hs, now).map((h) => h.ticker)).toEqual(['B', 'A']);
  });

  it('shows up in "How your 10 look"', () => {
    const row = portfolioHealth(demoPortfolio).find((r) => r.id === 'story')!;
    expect(row.title).toBe('TIDE is due a story check');
    expect(row.action).toBe('Check the story of TIDE');
    const allChecked = demoPortfolio.map((h) => ({ ...h, storyCheck: { at: new Date().toISOString(), keep: [], rethink: [] } }));
    expect(portfolioHealth(allChecked).find((r) => r.id === 'story')!.tone).toBe('good');
  });
});
