import { describe, expect, it } from 'vitest';
import { DEFAULT_RESEARCH_SETTINGS, pickForReader, usesDefaultFilters } from '@hb/shared';
import type { ReportSummary } from '../api/types.ts';
import { weekFromApp } from './notify.ts';
import { waitingPicks } from './undecided.ts';
import { localDay, picksForYou, type SharedDay } from './yourPicks.ts';

const shared: SharedDay[] = [
  { date: '2026-12-08', picks: [{ reportId: 'new', groups: ['default'] }, { reportId: 'other', groups: ['g_other'] }] },
  { date: '2026-12-06', picks: [{ reportId: 'mine', groups: ['g_mine'] }] },
  { date: '2026-11-27', picks: [{ reportId: 'old', groups: ['default'] }] },
];

describe('who gets the day’s pick', () => {
  const byGroup = new Map([['default', 'D'], ['g_a', 'A']]);
  it('prefers the pick made for your group', () => {
    expect(pickForReader(byGroup, 'g_a', true)).toBe('A');
  });
  it('gives a "default" pick to people on the default filters, and only to them', () => {
    expect(pickForReader(byGroup, 'g_default_hash', true)).toBe('D');
    expect(pickForReader(byGroup, 'g_custom', false)).toBeUndefined();
    expect(pickForReader(new Map([['g_a', 'A']]), 'g_default_hash', true)).toBeUndefined();
  });
  it('knows the default filters, whatever order they were saved in', () => {
    expect(usesDefaultFilters(undefined)).toBe(true);
    expect(usesDefaultFilters({ markets: [...DEFAULT_RESEARCH_SETTINGS.markets].reverse() })).toBe(true);
    expect(usesDefaultFilters({ minRoicPct: DEFAULT_RESEARCH_SETTINGS.minRoicPct + 5 })).toBe(false);
  });
});

describe('which picks are yours', () => {
  it('your own days, plus default picks since you joined', () => {
    expect([...picksForYou({ own: ['mine', null, undefined], shared, defaultFilters: true, joined: '2026-12-05' })]).toEqual(['mine', 'new']);
  });
  it('counts the day you joined, not the day before', () => {
    expect(picksForYou({ own: [], shared, defaultFilters: true, joined: '2026-12-08' }).has('new')).toBe(true);
    expect(picksForYou({ own: [], shared, defaultFilters: true, joined: '2026-12-09' }).size).toBe(0);
  });
  it('with your own filters, or no join date, only your own days', () => {
    expect([...picksForYou({ own: ['mine'], shared, defaultFilters: false, joined: '2026-11-01' })]).toEqual(['mine']);
    expect([...picksForYou({ own: ['mine'], shared, defaultFilters: true, joined: null })]).toEqual(['mine']);
  });
  it('reads the join date as a calendar day', () => {
    expect(localDay(new Date(2026, 11, 5, 23, 30).toString())).toBe('2026-12-05');
    expect(localDay(undefined)).toBeNull();
    expect(localDay('soon')).toBeNull();
  });
  it('a pick that isn’t yours never waits on you, nor shows as a new pick in your week', () => {
    const r = (id: string, yours?: boolean): ReportSummary => ({ id, createdAt: '2026-12-08T06:00:00.000Z', ticker: id, name: id, oneLiner: '', fitScore: 5, status: 'new', days: 1, yours });
    const now = new Date('2026-12-10T12:00:00Z');
    const reports = [r('A'), r('B', true), r('C', false)];
    expect(waitingPicks(reports, now).map((x) => x.id)).toEqual(['A', 'B']);
    expect(weekFromApp({ reports, now }).picks.map((p) => p.id).sort()).toEqual(['A', 'B']);
  });
});
