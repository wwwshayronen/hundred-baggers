import { describe, expect, it } from 'vitest';
import { demoReport } from '../api/demoData.ts';
import { ageLabel, daysBetween, describeFreshness, freshnessSummary, periodEnd, prettyPeriod, sourceSite } from './freshness.ts';

describe('freshness', () => {
  it('orders period labels by when they end', () => {
    expect(periodEnd('Q3 2026')!).toBeGreaterThan(periodEnd('2025')!);
    expect(periodEnd('2026')!).toBeGreaterThan(periodEnd('Q3 2026')!);
    expect(periodEnd('2026-10')!).toBeGreaterThan(periodEnd('Q3 2026')!);
    expect(periodEnd('FY2024')).toBe(2025);
    expect(periodEnd('2026 Q1')).toBeCloseTo(2026.25);
    expect(periodEnd('TTM')).toBeNull();
  });

  it('prints months in words', () => {
    expect(prettyPeriod('2026-10')).toBe('Oct 2026');
    expect(prettyPeriod('Q3 2026')).toBe('Q3 2026');
  });

  it('shows the site a source lives on', () => {
    expect(sourceSite('https://www.globenewswire.com/news-release/x')).toBe('globenewswire.com');
    expect(sourceSite('not a url')).toBe('not a url');
  });

  it('says how long ago in plain words', () => {
    expect(ageLabel(0)).toBe('today');
    expect(ageLabel(1)).toBe('yesterday');
    expect(ageLabel(5)).toBe('5 days ago');
    expect(ageLabel(21)).toBe('3 weeks ago');
    expect(ageLabel(120)).toBe('4 months ago');
    expect(ageLabel(400)).toBe('a year ago');
    expect(daysBetween('2026-11-01T08:00:00Z', new Date('2026-11-29T20:00:00Z'))).toBe(28);
  });

  it('summarises a report', () => {
    const now = new Date(demoReport.createdAt);
    const f = describeFreshness(demoReport, now);
    expect(f.researchedAgo).toBe('today');
    expect(f.stale).toBe(false);
    expect(f.numbersThrough).toBe('2025');
    expect(f.sourceCount).toBe(demoReport.sources.length);
    expect(freshnessSummary(f)).toBe(`Researched today · numbers to 2025 · ${demoReport.sources.length} sources`);
  });

  it('flags research older than 90 days, unless a deep dive refreshed it', () => {
    const old = { ...demoReport, createdAt: '2026-01-10T09:00:00Z' };
    const now = new Date('2026-11-29T12:00:00Z');
    expect(describeFreshness(old, now).stale).toBe(true);
    const refreshed = {
      ...old,
      chapters: [...old.chapters, { day: 2, date: '2026-11-20', title: 'x', body: '', findings: [], scoreChange: 0 }],
    };
    const f = describeFreshness(refreshed, now);
    expect(f.stale).toBe(false);
    expect(f.lastDeepDive?.ago).toBe('9 days ago');
    expect(freshnessSummary(f).startsWith('Updated 9 days ago')).toBe(true);
  });
});
