import { describe, expect, it } from 'vitest';
import type { Chapter } from '@hb/shared';
import { anglesCovered, changeWords, journeySummary, readyToDecide, scoreJourney, shortDate } from './deepDives.ts';

const ch = (day: number, title: string, scoreChange = 0): Chapter =>
  ({ day, date: `2026-11-${String(day).padStart(2, '0')}`, title, body: '', findings: [], scoreChange });

const dived = { fitScore: 8.2, chapters: [ch(1, 'Why Claude picked it'), ch(2, 'Management: who runs it and how they’re paid', 0.6), ch(3, 'The bear case, argued hard', -0.2)] };

describe('deep dives', () => {
  it('walks the score back from today’s fit score', () => {
    expect(scoreJourney(dived).map((s) => s.scoreAfter)).toEqual([7.8, 8.4, 8.2]);
    expect(scoreJourney({ fitScore: 7.4, chapters: [ch(1, 'x')] })).toHaveLength(1);
  });

  it('sums up the journey in plain words', () => {
    expect(journeySummary(dived)).toBe('Started at 7.8, now 8.2 after 2 deep dives — the case got stronger.');
    expect(journeySummary({ fitScore: 6, chapters: [ch(1, 'x'), ch(2, 'y', -1)] })).toBe('Started at 7.0, now 6.0 after 1 deep dive — the case got weaker.');
    expect(journeySummary({ fitScore: 6, chapters: [ch(1, 'x')] })).toBe('');
  });

  it('describes each change', () => {
    expect(changeWords(0)).toEqual({ text: 'Score unchanged', tone: 'neutral' });
    expect(changeWords(0.5)).toEqual({ text: '+0.5 · case stronger', tone: 'good' });
    expect(changeWords(-0.2).text).toBe('−0.2 · case a little weaker');
    expect(changeWords(1.5).text).toBe('+1.5 · case a lot stronger');
  });

  it('finds which angles were covered from titles, ignoring the original pick', () => {
    const { covered, open } = anglesCovered(dived.chapters);
    expect(covered.map((a) => a.key)).toEqual(['management', 'bear']);
    expect(open).toHaveLength(4);
    expect(anglesCovered([ch(1, 'Why Claude picked it — management is great')]).covered).toHaveLength(0);
    expect(anglesCovered([ch(1, 'x'), ch(2, 'Valuation: what would 100× need?')]).covered.map((a) => a.key)).toEqual(['valuation']);
  });

  it('nudges to decide after two dives on an undecided stock only', () => {
    expect(readyToDecide({ ...dived, status: 'researching' })).toBe(true);
    expect(readyToDecide({ ...dived, status: 'added' })).toBe(false);
    expect(readyToDecide({ chapters: dived.chapters.slice(0, 2), status: 'researching' })).toBe(false);
  });

  it('formats dates short', () => {
    expect(shortDate('2026-12-03')).toBe('Dec 3');
    expect(shortDate('soon')).toBe('soon');
  });
});
