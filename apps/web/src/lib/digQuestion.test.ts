import { describe, expect, it } from 'vitest';
import { DIG_ANGLES, isDigAngle, tallyQuestions, type Chapter } from '@hb/shared';
import { DIG_QUESTIONS, coveredOn, digOptions, digToast, questionText, storedQuestion } from './digQuestion.ts';

const ch = (day: number, title: string, date = '2026-12-05'): Chapter => ({ day, date, title, body: '', findings: [], scoreChange: 0 });

describe('digOptions', () => {
  it('lists every angle once, then “let Claude choose” last', () => {
    const opts = digOptions([ch(1, 'Why Claude picked it')]);
    expect(opts.map((o) => o.key)).toEqual([...DIG_ANGLES, 'any']);
    expect(opts.every((o) => !o.coveredOn)).toBe(true);
  });

  it('puts angles a deep dive already covered after the open ones, with the date', () => {
    const opts = digOptions([ch(1, 'Why Claude picked it'), ch(2, 'Moat & competitors: can anyone copy it?', '2026-12-05'), ch(3, 'The bear case, argued hard', '2026-12-06')]);
    expect(opts.map((o) => o.key)).toEqual(['management', 'customers', 'valuation', 'news', 'moat', 'bear', 'any']);
    expect(opts.find((o) => o.key === 'moat')?.coveredOn).toBe('Dec 5');
    expect(opts.find((o) => o.key === 'bear')?.coveredOn).toBe('Dec 6');
  });

  it('ignores the original pick (day 1) even if its title mentions an angle', () => {
    expect(coveredOn([ch(1, 'Risks and competitors at a glance')], 'moat')).toBeUndefined();
  });
});

describe('question words', () => {
  it('every angle has a plain question ending in “?” and a hint', () => {
    for (const k of DIG_ANGLES) {
      expect(DIG_QUESTIONS[k].q.endsWith('?')).toBe(true);
      expect(DIG_QUESTIONS[k].hint.length).toBeGreaterThan(20);
    }
  });

  it('no question means Claude chooses', () => {
    expect(questionText(undefined)).toBe('Whatever matters most next');
    expect(questionText('any')).toBe('Whatever matters most next');
    expect(questionText('moat')).toBe('Could a bigger rival crush it?');
  });

  it('stores only real angles', () => {
    expect(storedQuestion('any')).toBeUndefined();
    expect(storedQuestion(null)).toBeUndefined();
    expect(storedQuestion('bear')).toBe('bear');
  });

  it('toasts say what happens tomorrow', () => {
    expect(digToast('NWND', 'moat', false)).toBe('Tomorrow Claude digs into NWND: “Could a bigger rival crush it?”');
    expect(digToast('NWND', 'any', false)).toBe('Tomorrow you get a deep dive on NWND instead of a new pick');
    expect(digToast('NWND', 'any', true)).toBe('Question changed — Claude chooses the angle for NWND');
  });
});

describe('tallyQuestions (what the research run sees)', () => {
  it('counts each question; missing or unknown counts as “any”', () => {
    expect(tallyQuestions(['moat', 'moat', undefined, 'bear', 'nonsense', null])).toEqual({ moat: 2, bear: 1, any: 3 });
    expect(tallyQuestions([])).toEqual({});
  });

  it('isDigAngle accepts only the six angles', () => {
    expect(DIG_ANGLES.every(isDigAngle)).toBe(true);
    expect(isDigAngle('valuation ')).toBe(false);
    expect(isDigAngle(3)).toBe(false);
  });
});
