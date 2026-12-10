import { describe, expect, it } from 'vitest';
import { MAX_TIP_ANSWERS, queueTips, tipAnswerFresh, tipKey, type TipRequest } from '@hb/shared';
import { tipAnswerProblems, validateDraft, type ResearchDraft, type TipAnswerDraft } from '@hb/shared/research';
import { demoHistory } from '../api/demoData.ts';
import { askState } from './tipCheck.ts';

describe('tipKey', () => {
  it('gives one tidy key per name or ticker as typed', () => {
    expect(tipKey('$NWND')).toBe('nwnd');
    expect(tipKey('  Northwind Labs, Inc. ')).toBe('northwind-labs-inc');
    expect(tipKey('BRK.B')).toBe('brk-b');
    expect(tipKey('Zürich Insurance')).toBe('zürich-insurance');
    expect(tipKey('$$$')).toBe('');
    expect(tipKey('a'.repeat(39) + ' bc').length).toBeLessThanOrEqual(40);
    expect(tipKey('a'.repeat(39) + ' bc').endsWith('-')).toBe(false);
  });
});

const req = (key: string, query: string, askedAt: string, more: Partial<TipRequest> = {}) => ({ key, query, askedAt, ...more });

describe('queueTips (the research queue’s tips[])', () => {
  const now = new Date('2026-12-10T12:00:00Z');

  it('counts people per company — most asked first, then longest waiting — with the usual spelling', () => {
    const q = queueTips([
      req('acme', 'Acme', '2026-12-09T10:00:00Z', { source: 'social' }),
      req('zeta', 'Zeta', '2026-12-08T10:00:00Z', { source: 'friend' }),
      req('acme', 'ACME', '2026-12-10T09:00:00Z', { source: 'paid' }),
      req('acme', 'ACME', '2026-12-10T10:00:00Z', { source: 'social' }),
      req('beta', 'Beta', '2026-12-10T08:00:00Z'),
    ], new Map(), now);
    expect(q.map((t) => [t.key, t.requests])).toEqual([['acme', 3], ['zeta', 1], ['beta', 1]]);
    expect(q[0]).toMatchObject({ query: 'ACME', heardFrom: { social: 2, paid: 1 }, since: '2026-12-09T10:00:00Z' });
    // Never a user id: just these fields.
    expect(Object.keys(q[0]!).sort()).toEqual(['heardFrom', 'key', 'query', 'requests', 'since']);
  });

  it('leaves out answered requests, broken keys, and companies with a fresh stored answer', () => {
    const answer = { verdict: 'not-a-fit' as const, answer: 'x', date: '2026-12-01' };
    const q = queueTips([
      req('acme', 'Acme', '2026-12-09T10:00:00Z', { answer }),
      req('Bad Key', 'Bad', '2026-12-09T10:00:00Z'),
      req('zeta', 'Zeta', '2026-12-09T10:00:00Z'),
      req('old', 'Old', '2026-12-09T10:00:00Z'),
    ], new Map([['zeta', { date: '2026-12-01' }], ['old', { date: '2026-10-01' }]]), now);
    expect(q.map((t) => t.key)).toEqual(['old']);
  });

  it('treats answers older than 30 days as stale', () => {
    expect(tipAnswerFresh({ date: '2026-11-15' }, new Date('2026-12-10T00:00:00Z'))).toBe(true);
    expect(tipAnswerFresh({ date: '2026-11-05' }, new Date('2026-12-10T00:00:00Z'))).toBe(false);
    expect(tipAnswerFresh(undefined)).toBe(false);
  });
});

describe('tip answers in the research draft (research/GUIDE.md step 5)', () => {
  const notAFit: TipAnswerDraft = {
    keys: ['apple', 'aapl'], verdict: 'not-a-fit', ticker: 'AAPL', name: 'Apple Inc.',
    answer: 'A great company, but far too big to grow 100× — it would have to be worth more than every stock in the world.',
    reasons: ['It is worth about $3.5 trillion, so 100× would be $350 trillion.', 'Its sales grow single digits a year now, not 20%+.'],
    sources: [{ title: '10-K', url: 'https://investor.apple.com' }, { title: 'Quote', url: 'https://finance.yahoo.com/quote/AAPL' }],
  };
  const draft = (tipAnswers: TipAnswerDraft[], picks: ResearchDraft['picks'] = []) => ({ date: '2026-12-11', picks, deepDives: [], tipAnswers }) as ResearchDraft;

  it('accepts a tip answer on its own (no pick or deep dive needed)', () => {
    expect(validateDraft(draft([notAFit]))).toEqual([]);
  });

  it('needs keys copied from the queue, each answered once', () => {
    expect(tipAnswerProblems([{ ...notAFit, keys: [] }])[0]).toMatch(/keys must list/);
    expect(tipAnswerProblems([{ ...notAFit, keys: ['Apple Inc'] }])[0]).toMatch(/not a tip key/);
    expect(tipAnswerProblems([notAFit, { ...notAFit, keys: ['aapl'] }])).toContain('tip key "aapl" is answered twice');
  });

  it('asks a "not a fit" for 2–4 plain reasons and 2 sources, and a short straight answer', () => {
    expect(tipAnswerProblems([{ ...notAFit, reasons: ['Too big to grow 100× from here.'] }])[0]).toMatch(/2–4 plain reasons/);
    expect(tipAnswerProblems([{ ...notAFit, sources: [notAFit.sources![0]!] }])[0]).toMatch(/at least 2 sources/);
    expect(tipAnswerProblems([{ ...notAFit, answer: 'No.' }])[0]).toMatch(/min 30/);
    expect(tipAnswerProblems([{ ...notAFit, ticker: undefined }])[0]).toMatch(/ticker is needed/);
  });

  it('points a "researched" answer at a report on that company', () => {
    const researched: TipAnswerDraft = { keys: ['acme'], verdict: 'researched', ticker: 'ACME', name: 'Acme', answer: 'It could fit: small, very profitable, and still growing fast — full research is in today’s report.', reportId: '2026-12-11-ACME' };
    expect(tipAnswerProblems([researched])).toEqual([]);
    expect(tipAnswerProblems([{ ...researched, reportId: undefined }])[0]).toMatch(/reportId is needed/);
    expect(tipAnswerProblems([{ ...researched, reportId: '2026-12-11-ZETA' }])[0]).toMatch(/not a report on ACME/);
    expect(tipAnswerProblems([{ ...notAFit, reportId: '2026-12-11-AAPL' }])[0]).toMatch(/only goes with verdict "researched"/);
  });

  it('lets a pick serve no group only when a tip answer opens it', () => {
    const pick = { groups: [], pick: { ticker: 'ACME' } } as unknown as ResearchDraft['picks'][number];
    const groupless = (d: ResearchDraft) => validateDraft(d).filter((p) => /groups must list/.test(p));
    expect(groupless(draft([], [pick]))).toHaveLength(1);
    const researched: TipAnswerDraft = { keys: ['acme'], verdict: 'researched', ticker: 'ACME', name: 'Acme', answer: 'It could fit: small, very profitable, and still growing fast — full research is in today’s report.', reportId: '2026-12-11-ACME' };
    expect(groupless(draft([researched], [pick]))).toEqual([]);
  });

  it(`answers at most ${MAX_TIP_ANSWERS} tips a day`, () => {
    const many = Array.from({ length: MAX_TIP_ANSWERS + 1 }, (_, i) => ({ ...notAFit, keys: [`co-${i}`] }));
    expect(tipAnswerProblems(many)[0]).toMatch(/at most 4 per day/);
  });
});

describe('askState (what the check offers next)', () => {
  const waiting = { key: 'acme', answer: undefined };
  const answered = { key: 'zeta', answer: { verdict: 'not-a-fit' as const, answer: 'x', date: '2026-12-09' } };

  it('opens the research when Claude already covered that exact ticker', () => {
    const s = askState('$nwnd', demoHistory, []);
    expect(s?.kind).toBe('researched');
  });

  it('remembers a request — waiting, then answered', () => {
    expect(askState('Acme', demoHistory, [waiting])?.kind).toBe('waiting');
    expect(askState('ZETA', demoHistory, [answered])?.kind).toBe('answered');
  });

  it('offers to ask otherwise — a name that only resembles researched names still gets asked', () => {
    expect(askState('Northwind Shipping', demoHistory, [])).toEqual({ kind: 'ask', key: 'northwind-shipping' });
    expect(askState('123', demoHistory, [])).toBeNull();
    expect(askState('  ', demoHistory, [])).toBeNull();
  });
});
