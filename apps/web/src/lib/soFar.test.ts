import { readFileSync, readdirSync } from 'node:fs';
import { DIG_ANGLES, type Report } from '@hb/shared';
import { describe, expect, it } from 'vitest';
import { demoReport } from '../api/demoData.ts';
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
});
