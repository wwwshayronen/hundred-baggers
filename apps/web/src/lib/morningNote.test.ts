import { describe, expect, it } from 'vitest';
import { MORNING_BODY_MAX, clip, morningChoiceOf, morningNote, morningNoteFor, sendsOn, weekdayOf, type MorningDive, type MorningTip } from '@hb/shared';

const pick = { id: 'kits-1', ticker: 'KITS', fitScore: 7.2, oneLiner: 'Eye-care glasses sold online, growing fast.' };
const answeredDive: MorningDive = {
  reportId: 'nwnd-1', ticker: 'NWND', asked: 'moat',
  chapter: { day: 3, title: 'Moat: can rivals copy it?', angle: 'moat', answer: 'Not easily — its routing data from 9,000 fleets would take years to rebuild.' },
};
const otherDive: MorningDive = {
  reportId: 'tide-1', ticker: 'TIDE', asked: 'management',
  chapter: { day: 2, title: 'Latest results', angle: 'news', answer: 'Sales grew 31% last quarter, a bit ahead of plan.' },
};
const tip: MorningTip = { key: 'zephyr', query: 'Zephyr', name: 'Zephyr Hydrogen', ticker: 'ZPHR', verdict: 'not-a-fit' };

describe('morningNote', () => {
  it('is null when nothing is new', () => {
    expect(morningNote({})).toBeNull();
    expect(morningNote({ dives: [], tips: [] })).toBeNull();
  });

  it('keeps the plain pick message when the pick is all there is', () => {
    const n = morningNote({ pick })!;
    expect(n.kind).toBe('pick');
    expect(n.title).toBe('Today’s pick: KITS · fit 7.2/10');
    expect(n.body).toBe(pick.oneLiner);
    expect(n.url).toBe('/#/today');
    expect(n.tag).toBe('daily-report');
  });

  it('leads with your answered question and opens that dive', () => {
    const n = morningNote({ dives: [otherDive, answeredDive] })!;
    expect(n.kind).toBe('question');
    expect(n.title).toBe('Claude answered your question on NWND');
    expect(n.body.startsWith('Not easily')).toBe(true);
    expect(n.body).toContain('Also: a new deep dive on TIDE.');
    expect(n.url).toBe('/#/report/nwnd-1/dives');
  });

  it('counts a goal question only when the dive checked that very item', () => {
    const goalDive: MorningDive = { reportId: 'n', ticker: 'NWND', asked: 'goal:1', chapter: { day: 4, title: 'On track?', angle: 'news', goal: 1, answer: 'On track.' } };
    expect(morningNote({ dives: [goalDive] })!.kind).toBe('question');
    expect(morningNote({ dives: [{ ...goalDive, chapter: { ...goalDive.chapter, goal: 0 } }] })!.kind).toBe('dive');
  });

  it('puts a tip answer ahead of other dives and the pick, and opens the answer', () => {
    const n = morningNote({ pick, dives: [otherDive], tips: [tip] })!;
    expect(n.kind).toBe('tip');
    expect(n.title).toBe('Claude looked into Zephyr Hydrogen for you');
    expect(n.body).toMatch(/^Not a fit for the 100-bagger profile/);
    expect(n.body).toContain('Also: a new deep dive on TIDE · today’s pick, KITS.');
    expect(n.url).toBe('/#/tips/zephyr');
  });

  it('names what you typed when Claude could not find the company', () => {
    const n = morningNote({ tips: [{ key: 'lumen-bio', query: 'Lumen Bio', verdict: 'not-found' }] })!;
    expect(n.title).toBe('Claude looked into Lumen Bio for you');
    expect(n.body).toContain('couldn’t find “Lumen Bio”');
  });

  it('sums up several of a kind in one also-line, not several notifications', () => {
    const second = { ...answeredDive, reportId: 'kora', ticker: 'KORA' };
    const n = morningNote({ dives: [answeredDive, second, otherDive], tips: [tip, { ...tip, key: 'b', name: 'Beta' }] })!;
    expect(n.body).toContain('Also: your question on KORA answered · 2 more tip answers · a new deep dive on TIDE.');
  });

  it('falls back to the dive title and keeps the old dive headline for unasked dives', () => {
    const n = morningNote({ dives: [{ ...otherDive, asked: undefined, chapter: { day: 5, title: 'What the boss said' } }] })!;
    expect(n.title).toBe('Deep dive day 5: TIDE');
    expect(n.body).toBe('What the boss said');
  });

  it('keeps bodies short enough for a lock screen', () => {
    const long = 'word '.repeat(80);
    const n = morningNote({ pick, dives: [{ ...answeredDive, chapter: { ...answeredDive.chapter, answer: long } }], tips: [tip] })!;
    const [lead, also] = n.body.split('\n');
    expect(lead!.endsWith('…')).toBe(true);
    expect(n.body.length).toBeLessThanOrEqual(MORNING_BODY_MAX + 2);
    expect(also).toMatch(/^Also: /);
  });

  it('never reads as a buy or sell call', () => {
    const verdicts = (['researched', 'not-a-fit', 'not-found'] as const).map((v) => morningNote({ tips: [{ ...tip, verdict: v }] })!);
    for (const n of verdicts) expect(`${n.title} ${n.body}`).not.toMatch(/\b(buy|sell|should|must|now or never)\b/i);
  });
});

describe('clip', () => {
  it('cuts at a word and adds an ellipsis', () => {
    expect(clip('short')).toBe('short');
    expect(clip('one two three four five', 12)).toBe('one two…');
  });
});

describe('morningNoteFor (your choice of what to hear about)', () => {
  it('everything: the usual note, any day', () => {
    expect(morningNoteFor({ pick }, 'all', 3)?.kind).toBe('pick');
  });

  it('only mine: no pick-only mornings, but the pick can ride along with your things', () => {
    expect(morningNoteFor({ pick }, 'mine', 3)).toBeNull();
    const n = morningNoteFor({ pick, tips: [tip] }, 'mine', 3)!;
    expect(n.kind).toBe('tip');
    expect(n.body).toContain('today’s pick, KITS');
    expect(morningNoteFor({ dives: [otherDive] }, 'mine', 3)?.kind).toBe('dive');
  });

  it('weekly: Sunday only', () => {
    expect(sendsOn('weekly', 3)).toBe(false);
    expect(sendsOn('weekly', 0)).toBe(true);
    expect(sendsOn('mine', 3)).toBe(true);
    expect(morningNoteFor({ pick, tips: [tip] }, 'weekly', 3)).toBeNull();
    expect(morningNoteFor({ pick, tips: [tip] }, 'weekly', 0)?.kind).toBe('tip');
  });

  it('reads the saved choice safely and knows the weekday of a date', () => {
    expect(morningChoiceOf('mine')).toBe('mine');
    expect(morningChoiceOf(undefined)).toBe('all');
    expect(morningChoiceOf('loud')).toBe('all');
    expect(weekdayOf('2026-12-13')).toBe(0); // a Sunday
    expect(weekdayOf('2026-12-14')).toBe(1);
  });
});
