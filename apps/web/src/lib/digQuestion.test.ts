import { describe, expect, it } from 'vitest';
import { answeredBy, chapterAngles, DIG_ANGLES, isDigAngle, tallyQuestions, type Chapter } from '@hb/shared';
import { answerProblems, validateDraft, type ResearchDraft } from '@hb/shared/research';
import { DIG_QUESTIONS, answeredQuestion, answeredWhen, coveredOn, digOptions, digToast, pendingQuestion, questionText, readyReason, storedQuestion } from './digQuestion.ts';
import { nwndDives } from '../api/demoData.ts';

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

describe('answered questions', () => {
  const asked = '2026-12-07T10:00:00.000Z';
  const dive = (day: number, extra: Partial<Chapter>): Chapter => ({ ...ch(day, 'Something new', '2026-12-08'), ...extra });

  it('a chapter’s own angle wins over its title; older dives are read from the title; day 1 has none', () => {
    expect(chapterAngles(dive(2, { angle: 'valuation', title: 'Moat & competitors' }))).toEqual(['valuation']);
    expect(chapterAngles(ch(2, 'Moat & competitors: can anyone copy it?'))).toEqual(['moat']);
    expect(chapterAngles({ day: 1, title: 'Moat', angle: 'moat' })).toEqual([]);
    expect(coveredOn([ch(1, 'x'), dive(2, { angle: 'customers' })], 'customers')).toBe('Dec 8');
  });

  it('a dive on your angle added after you asked answers it; earlier or other angles do not', () => {
    const before = dive(2, { angle: 'moat', addedAt: '2026-12-07T05:00:00.000Z' });
    const other = dive(3, { angle: 'bear', addedAt: '2026-12-08T05:00:00.000Z' });
    const after = dive(4, { angle: 'moat', addedAt: '2026-12-08T05:00:00.000Z' });
    expect(answeredBy('moat', asked, [before, other])).toBeUndefined();
    expect(answeredBy('moat', asked, [before, other, after])).toBe(after);
    expect(answeredBy(undefined, asked, [after])).toBeUndefined();
    expect(answeredBy('moat', undefined, [after])).toBeUndefined();
  });

  it('without addedAt, a dive counts from the day after its date', () => {
    expect(answeredBy('moat', asked, [ch(2, 'Moat & competitors', '2026-12-07')])).toBeUndefined();
    expect(answeredBy('moat', asked, [ch(2, 'Moat & competitors', '2026-12-08')])?.day).toBe(2);
  });

  it('pendingQuestion: only while researching, and only until it is answered', () => {
    const r = { status: 'researching' as const, question: 'moat' as const, decidedAt: asked, chapters: [ch(1, 'Why Claude picked it')] };
    expect(pendingQuestion(r)).toBe('moat');
    expect(pendingQuestion({ ...r, status: 'watchlist' })).toBeUndefined();
    expect(pendingQuestion({ ...r, chapters: [...r.chapters, dive(2, { angle: 'moat', addedAt: '2026-12-08T05:00:00.000Z' })] })).toBeUndefined();
    expect(pendingQuestion({ ...r, chapters: [...r.chapters, dive(2, { angle: 'bear', addedAt: '2026-12-08T05:00:00.000Z' })] })).toBe('moat');
  });
});

describe('your question, answered', () => {
  const dive = (day: number, extra: Partial<Chapter>): Chapter => ({ ...ch(day, 'Something new', '2026-12-08'), ...extra });
  const asked = '2026-12-07T10:00:00.000Z';
  const r = { status: 'researching' as const, question: 'moat' as const, decidedAt: asked, chapters: [ch(1, 'Why Claude picked it')] };
  const answer = dive(2, { angle: 'moat', addedAt: '2026-12-08T05:00:00.000Z', date: '2026-12-08' });

  it('answeredQuestion: the dive that answered it, only while researching', () => {
    expect(answeredQuestion(r)).toBeUndefined();
    expect(answeredQuestion({ ...r, chapters: [...r.chapters, answer] })).toEqual({ question: 'moat', chapter: answer });
    expect(answeredQuestion({ ...r, status: 'watchlist', chapters: [...r.chapters, answer] })).toBeUndefined();
    expect(answeredQuestion({ ...r, question: undefined, chapters: [...r.chapters, answer] })).toBeUndefined();
    // Asking a new question after the answer: the old answer no longer counts for it.
    expect(answeredQuestion({ ...r, question: 'bear', decidedAt: '2026-12-08T09:00:00.000Z', chapters: [...r.chapters, answer] })).toBeUndefined();
  });

  it('answeredWhen: today, yesterday, or the date', () => {
    const now = new Date(2026, 11, 8, 9, 30);
    expect(answeredWhen('2026-12-08', now)).toBe('today');
    expect(answeredWhen('2026-12-07', now)).toBe('yesterday');
    expect(answeredWhen('2026-12-03', now)).toBe('on Dec 3');
  });

  it('readyReason: an answered question nudges toward a decision even after one dive', () => {
    expect(readyReason(r)).toBeUndefined();
    expect(readyReason({ ...r, chapters: [...r.chapters, answer] })).toBe('answered');
    const two = [...r.chapters, dive(2, { angle: 'bear', date: '2026-12-06' }), dive(3, { angle: 'news', date: '2026-12-07' })];
    expect(readyReason({ ...r, chapters: two })).toBe('dives');
    expect(readyReason({ ...r, status: 'added', chapters: [...r.chapters, answer] })).toBeUndefined();
  });

  it('the demo has a valid answer for every question (so “skip to tomorrow” always answers yours)', () => {
    for (const a of DIG_ANGLES) {
      expect(nwndDives[a].angle).toBe(a);
      expect(answerProblems(nwndDives[a].answer!, a)).toEqual([]);
    }
  });
});

describe('deep-dive drafts (research/GUIDE.md)', () => {
  const base = { date: '2026-12-08', picks: [], deepDives: [{
    reportId: '2026-12-01-PDEX', angle: 'moat' as const, title: 'Moat & competitors: who else makes the drills?',
    answer: 'Not easily. Switching a surgical drill supplier takes years of approvals, and no rival has tried.',
    body: 'x'.repeat(400), findings: [], scoreChange: 0.3,
  }] };
  const problems = (patch: object) => validateDraft({ ...base, deepDives: [{ ...base.deepDives[0]!, ...patch }] } as ResearchDraft);

  it('accepts a dive with an angle and a 1–2 sentence answer', () => {
    expect(validateDraft(base)).toEqual([]);
  });

  it('needs a known angle', () => {
    expect(problems({ angle: undefined })[0]).toMatch(/angle must be one of/);
    expect(problems({ angle: 'price' })[0]).toMatch(/angle must be one of/);
  });

  it('needs a short, straight answer', () => {
    expect(problems({ answer: undefined })[0]).toMatch(/answer must be a string/);
    expect(problems({ answer: 'Yes.' })[0]).toMatch(/min 30/);
    expect(problems({ answer: 'a'.repeat(300) })[0]).toMatch(/under 280/);
    expect(problems({ answer: 'Yes, mostly. The moat is real. But the price is high.' })[0]).toMatch(/1–2 sentences \(found 3\)/);
    expect(answerProblems('Mostly yes: U.S. hospitals rarely switch, and its 41 ports take years to copy.', 'a')).toEqual([]);
  });
});
