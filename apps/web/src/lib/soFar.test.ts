import { readFileSync, readdirSync } from 'node:fs';
import { DIG_ANGLES, type Report } from '@hb/shared';
import { describe, expect, it } from 'vitest';
import { demoReport, demoTide, nwndDives, nwndGoalDives } from '../api/demoData.ts';
import { askList, soFar } from './soFar.ts';

const drops = new URL('../../../../research/', import.meta.url);
const real: Report[] = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: Report }[]).map((p) => p.pick));

describe('what the research already says', () => {
  it('has a first answer to at least five of the six questions for every real company, in the research’s own words', () => {
    expect(real.length).toBeGreaterThan(20);
    for (const r of real) {
      const all = JSON.stringify(r).toLowerCase();
      const known = DIG_ANGLES.map((a) => soFar(r, a)).filter((s) => s.texts.length);
      expect(known.length, r.ticker).toBeGreaterThanOrEqual(5);
      for (const s of known) {
        expect(s.more, r.ticker).toBeDefined();
        for (const t of s.texts) expect(all, r.ticker).toContain(JSON.stringify(t).slice(1, -1).toLowerCase());
      }
    }
  });

  it('answers the customers question for most real companies', () => {
    expect(real.filter((r) => soFar(r, 'customers').texts.length).length / real.length).toBeGreaterThan(0.8);
  });

  it('puts what is least settled first and strong answers last', () => {
    const grades = askList(demoReport).common.map((a) => a.soFar.graded?.grade ?? 'none');
    const rank = grades.map((g) => ['bad', 'ok', 'none', 'good'].indexOf(g));
    expect(rank).toEqual([...rank].sort((a, b) => a - b));
    expect(grades).toHaveLength(6);
  });

  it('calls an undecided moat unclear, and says so when the report has nothing', () => {
    expect(soFar(demoReport, 'moat')).toMatchObject({ graded: { what: 'Hard to copy?', grade: 'ok', word: 'Unclear' } });
    const empty = { ...demoReport, sections: [], checklist: [], bear: [], story: '' };
    for (const a of DIG_ANGLES) expect(soFar(empty, a).texts).toEqual([]);
  });

  it('puts a dive’s short answer in place of the first one, newest dive first, and keeps every question once', () => {
    const { answered, common, plan } = askList(demoTide);
    expect(answered.map((a) => [a.key, a.dive?.day])).toEqual([['bear', 3], ['moat', 2]]);
    expect(answered[1]!.soFar).toMatchObject({ texts: [demoTide.chapters[1]!.answer], more: { place: { tab: 'dives', spot: 'day-2' } } });
    expect([...answered, ...common].map((a) => a.key).sort()).toEqual([...DIG_ANGLES].sort());
    expect(plan).toHaveLength(demoTide.mustGoRight.length);
  });

  it('shows the newest of two dives on one question, and what an older dive without an answer found', () => {
    const old = { ...nwndDives.moat, answer: undefined, day: 2, date: '2026-12-01' };
    const one = askList({ ...demoReport, chapters: [...demoReport.chapters, old] });
    expect(one.answered[0]!.soFar.texts).toEqual(old.findings.slice(0, 2));
    const two = askList({ ...demoReport, chapters: [...demoReport.chapters, old, { ...nwndDives.moat, day: 3, date: '2026-12-02' }] });
    expect(two.answered).toHaveLength(1);
    expect(two.answered[0]).toMatchObject({ dive: { day: 3 }, soFar: { texts: [nwndDives.moat.answer] } });
  });

  it('a dive that checked one goal answers that goal, not "what’s new"', () => {
    const { answered, common, plan } = askList({ ...demoReport, chapters: [...demoReport.chapters, { ...nwndGoalDives[0]!, day: 2, date: '2026-12-01' }] });
    expect(answered.map((a) => a.key)).toEqual(['goal:0']);
    expect(common.map((a) => a.key)).toContain('news');
    expect(plan.map((a) => a.key)).not.toContain('goal:0');
  });
});
