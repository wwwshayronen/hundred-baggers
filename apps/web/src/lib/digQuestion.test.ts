import { describe, expect, it } from 'vitest';
import { answeredBy, answers, chapterAngles, DIG_ANGLES, goalIndex, isDigAngle, isDigQuestion, questionAngle, tallyQuestions, type Chapter } from '@hb/shared';
import { answerProblems, validateDraft, type ResearchDraft } from '@hb/shared/research';
import { DIG_QUESTIONS, GOAL_HINT, answeredQuestion, answeredWhen, chapterQuestion, coveredOn, digOptions, digToast, goalText, pendingQuestion, questionText, readyReason, storedQuestion, type DigChoice } from './digQuestion.ts';
import { nwndDives, nwndGoalDives } from '../api/demoData.ts';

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

describe('questions about this company’s own plan (“Still on track: …?”)', () => {
  const goals = ['Keep growing 25%+ for 10 years', 'Fuel cards reach 20% of sales by 2030.', 'Founders stay in charge'];
  const dive = (day: number, extra: Partial<Chapter>): Chapter => ({ ...ch(day, 'Latest filings & news', '2026-12-06'), ...extra });

  it('turns each “must go right” item into a question, keeping its own capitals', () => {
    expect(goalText('Fuel cards reach 20% of sales by 2030.')).toBe('Still on track: Fuel cards reach 20% of sales by 2030?');
    expect(questionText('goal:2', goals)).toBe('Still on track: Founders stay in charge?');
    expect(questionText('goal:2')).toBe('Is the plan still on track?');
    expect(questionText('goal:9' as DigChoice, goals)).toBe('Whatever matters most next');
  });

  it('lists the company’s questions first, under their own group, then the six angles', () => {
    const opts = digOptions([ch(1, 'Why Claude picked it')], goals);
    expect(opts.map((o) => o.key)).toEqual(['goal:0', 'goal:1', 'goal:2', ...DIG_ANGLES, 'any']);
    expect(opts.map((o) => o.group)).toEqual(['company', 'company', 'company', ...DIG_ANGLES.map(() => 'general'), 'any']);
    expect(opts[0]!.hint).toBe(GOAL_HINT);
  });

  it('skips blank items, caps the list, and works with no list at all', () => {
    expect(digOptions([], ['A', '  ', 'C', 'D', 'E', 'F']).filter((o) => o.group === 'company').map((o) => o.key)).toEqual(['goal:0', 'goal:2', 'goal:3']);
    expect(digOptions([]).some((o) => o.group === 'company')).toBe(false);
  });

  it('a goal is “checked” only by a dive on that very item — a plain news dive covers news, not the goal', () => {
    const chapters = [ch(1, 'Why Claude picked it'), dive(2, { angle: 'news' }), dive(3, { angle: 'news', goal: 1, date: '2026-12-07' })];
    const opts = digOptions(chapters, goals);
    expect(opts.find((o) => o.key === 'goal:1')?.coveredOn).toBe('Dec 7');
    expect(opts.find((o) => o.key === 'goal:0')?.coveredOn).toBeUndefined();
    expect(opts.filter((o) => o.group === 'company').map((o) => o.key)).toEqual(['goal:0', 'goal:2', 'goal:1']);
  });

  it('answeredBy / answers: only the dive on that item answers a goal question; it also counts as a news dive', () => {
    const asked = '2026-12-06T10:00:00Z';
    const news = dive(2, { angle: 'news', addedAt: '2026-12-07T03:00:00Z' });
    const goal1 = dive(3, { angle: 'news', goal: 1, addedAt: '2026-12-08T03:00:00Z' });
    expect(answeredBy('goal:1', asked, [news])).toBeUndefined();
    expect(answeredBy('goal:1', asked, [news, goal1])).toBe(goal1);
    expect(answeredBy('goal:0', asked, [news, goal1])).toBeUndefined();
    expect(answers(goal1, 'news')).toBe(true);
    expect(answers({ ...goal1, day: 1 }, 'goal:1')).toBe(false);
  });

  it('goalIndex / isDigQuestion accept only goal:0..3', () => {
    expect(goalIndex('goal:0')).toBe(0);
    expect(goalIndex('goal:3')).toBe(3);
    expect(goalIndex('goal:4')).toBeUndefined();
    expect(goalIndex('goal:-1')).toBeUndefined();
    expect(goalIndex('goal:1x')).toBeUndefined();
    expect(isDigQuestion('goal:1')).toBe(true);
    expect(isDigQuestion('moat')).toBe(true);
    expect(isDigQuestion('price')).toBe(false);
    expect(questionAngle('goal:1')).toBe('news');
  });

  it('the queue counts goal questions by item; the words are quoted everywhere the question shows', () => {
    expect(tallyQuestions(['goal:1', 'goal:1', 'moat', 'goal:7'])).toEqual({ 'goal:1': 2, moat: 1, any: 1 });
    expect(digToast('NWND', 'goal:1', false, goals)).toBe('Tomorrow Claude digs into NWND: “Still on track: Fuel cards reach 20% of sales by 2030?”');
    expect(storedQuestion('goal:1')).toBe('goal:1');
    expect(chapterQuestion({ angle: 'news', goal: 1 }, goals)).toBe('Still on track: Fuel cards reach 20% of sales by 2030?');
    expect(chapterQuestion({ angle: 'news' }, goals)).toBe(DIG_QUESTIONS.news.q);
    expect(chapterQuestion({})).toBeUndefined();
  });

  it('the pending → answered flow works for a goal question', () => {
    const r = { status: 'researching' as const, question: 'goal:1' as const, decidedAt: '2026-12-06T10:00:00Z', chapters: [ch(1, 'Why Claude picked it')] };
    expect(pendingQuestion(r)).toBe('goal:1');
    const answer = dive(2, { angle: 'news', goal: 1, addedAt: '2026-12-07T03:00:00Z' });
    expect(answeredQuestion({ ...r, chapters: [...r.chapters, answer] })?.chapter).toBe(answer);
    expect(readyReason({ ...r, chapters: [...r.chapters, answer] })).toBe('answered');
  });

  it('the demo has a valid on-track answer for each of Northwind’s items', () => {
    nwndGoalDives.forEach((d, i) => {
      expect(d.goal).toBe(i);
      expect(d.angle).toBe('news');
      expect(answerProblems(d.answer!, `goal ${i}`)).toEqual([]);
    });
  });

  it('drafts: goal needs angle news and a valid index', () => {
    const base = { date: '2026-12-09', picks: [], deepDives: [{
      reportId: '2026-12-01-PDEX', angle: 'news' as const, goal: 1, title: 'On track? Hospital wins',
      answer: 'Behind: it won 3 new hospitals this year, not the 8 the plan needs, but the pipeline doubled.',
      body: 'x'.repeat(400), findings: [], scoreChange: 0,
    }] };
    const problems = (patch: object) => validateDraft({ ...base, deepDives: [{ ...base.deepDives[0]!, ...patch }] } as ResearchDraft);
    expect(validateDraft(base)).toEqual([]);
    expect(problems({ angle: 'moat' })[0]).toMatch(/needs angle "news"/);
    expect(problems({ goal: 4 })[0]).toMatch(/goal must be 0\.\.3/);
    expect(problems({ goal: 1.5 })[0]).toMatch(/goal must be/);
  });
});
