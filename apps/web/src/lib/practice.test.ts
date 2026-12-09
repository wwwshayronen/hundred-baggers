import { beforeEach, describe, expect, it } from 'vitest';
import type { Report } from '@hb/shared';
import { demoReport, demoTide } from '../api/demoData.ts';
import { buildRound, cleanPractice, gradeQuestions, gradeRule, MIN_ROUND, pairQuestions, readPractice, recordRound, resetPracticeCache, riskQuestions, roundVerdict, ROUND_SIZE, seeded } from './practice.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const nwnd = demoReport as Report;
const tide = demoTide as Report;
const right = (q: { options: { correct: boolean; text: string }[] }) => q.options.filter((o) => o.correct);

describe('grade questions', () => {
  it('asks only where the plain rule explains the research’s grade, with one right answer', () => {
    const qs = gradeQuestions(nwnd);
    expect(qs.length).toBeGreaterThanOrEqual(6);
    for (const q of qs) {
      expect(right(q)).toHaveLength(1);
      expect(q.options.map((o) => o.text)).toEqual(['Strong', 'Okay', 'Weak']);
      expect(q.metric?.grade).toBeDefined();
      expect(right(q)[0]!.text).toBe({ good: 'Strong', ok: 'Okay', bad: 'Weak' }[q.metric!.grade]);
      expect(q.see).toMatchObject({ reportId: nwnd.id, tab: 'numbers', focus: [q.skill] });
    }
    expect(qs.some((q) => q.skill === 'freeCashFlow')).toBe(false);
  });

  it('skips a number whose grade the rule would not give', () => {
    const odd = structuredClone(nwnd);
    const m = odd.sections.flatMap((s) => s.metrics).find((x) => x.key === 'roic')!;
    m.grade = 'bad'; // 27.5% would be Strong by the rule
    expect(gradeQuestions(odd).some((q) => q.skill === 'roic')).toBe(false);
  });

  it('reads well for debt and buybacks', () => {
    const t = gradeQuestions(tide).find((q) => q.skill === 'netCash');
    expect(t?.prompt).toMatch(/^TIDE owes \$42M more than it holds in cash\./);
    const b = structuredClone(nwnd);
    const sc = b.sections.flatMap((s) => s.metrics).find((x) => x.key === 'shareCount')!;
    sc.value = -1.5; sc.grade = 'good';
    expect(gradeQuestions(b).find((q) => q.skill === 'shareCount')?.prompt).toMatch(/buys back 1\.5% of its shares/);
  });

  it('states the same rules as the ruler on the report', () => {
    expect(gradeRule('revenueGrowth')).toBe('Strong: 20% a year or more · Okay: 10–20% a year · Weak: under 10% a year');
  });
});

describe('pair questions', () => {
  it('knows when lower is better and skips numbers too close to call', () => {
    const qs = pairQuestions(nwnd, tide);
    const by = (k: string) => qs.find((q) => q.skill === k);
    expect(right(by('shareCount')!)[0]!.text).toBe('TIDE'); // 0.6% beats 2.1%
    expect(by('marketCap')).toBeUndefined(); // $640M vs $910M — both small, too close to call
    expect(right(by('insiderOwnership')!)[0]!.text).toBe('NWND');
    expect(by('priceToFcf')).toBeUndefined(); // 26.7× vs 29.4× — same grade, close
    expect(by('grossMargin')).toBeUndefined(); // 71% vs 65%
    for (const q of qs) expect(right(q)).toHaveLength(1);
    const big = structuredClone(tide);
    big.sections.flatMap((s) => s.metrics).find((m) => m.key === 'marketCap')!.value = 4e9;
    expect(right(pairQuestions(nwnd, big).find((q) => q.skill === 'marketCap')!)[0]!.text).toBe('NWND'); // smaller = more room
    // same id whichever way round
    expect(pairQuestions(tide, nwnd).map((q) => q.id).sort()).toEqual(qs.map((q) => q.id).sort());
  });
});

describe('risk questions', () => {
  it('hides one “could fail” line among two reasons it could win', () => {
    const [q] = riskQuestions(tide, seeded(3));
    expect(q!.options).toHaveLength(3);
    expect(tide.bear).toContain(right(q!)[0]!.text);
    expect(q!.options.filter((o) => !o.correct).every((o) => tide.bull.includes(o.text))).toBe(true);
    expect(riskQuestions({ ...tide, bull: ['only one'] })).toEqual([]);
  });
});

describe('a round', () => {
  it('mixes kinds, never repeats a number on a company, and avoids two “Strong” answers in a row', () => {
    for (let seed = 1; seed < 40; seed++) {
      const qs = buildRound([nwnd, tide], { rng: seeded(seed) });
      expect(qs).toHaveLength(ROUND_SIZE);
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
      expect(new Set(qs.map((q) => `${q.see.reportId}:${q.skill}`)).size).toBe(qs.length);
      expect(new Set(qs.map((q) => q.kind))).toEqual(new Set(['grade', 'pair', 'risk']));
      const g = qs.filter((q) => q.kind === 'grade').map((q) => right(q)[0]!.text);
      for (let i = 1; i < g.length; i++) expect(g[i]).not.toBe(g[i - 1]);
    }
  });

  it('prefers questions you haven’t seen lately', () => {
    const first = buildRound([nwnd, tide], { rng: seeded(7) });
    const next = buildRound([nwnd, tide], { rng: seeded(7), recent: first.map((q) => q.id) });
    expect(next.filter((q) => first.some((f) => f.id === q.id)).length).toBeLessThanOrEqual(1);
  });

  it('works with a single report (no pairs) and with none', () => {
    const one = buildRound([nwnd], { rng: seeded(1) });
    expect(one.length).toBeGreaterThanOrEqual(MIN_ROUND);
    expect(one.some((q) => q.kind === 'pair')).toBe(false);
    expect(buildRound([])).toEqual([]);
  });

  it('gives a kind verdict for every score', () => {
    expect(roundVerdict(5, 5).title).toMatch(/sharp/);
    expect(roundVerdict(3, 5).title).toBe('Good reading');
    expect(roundVerdict(1, 5).title).toMatch(/practice is for/);
  });
});

describe('progress', () => {
  beforeEach(() => { mem.clear(); resetPracticeCache(); });

  it('records rounds, first-try results per skill, and recent ids', () => {
    const qs = buildRound([nwnd, tide], { rng: seeded(2) });
    recordRound(qs, [true, false, true, true, false], 1000);
    const p = readPractice();
    expect(p.rounds).toBe(1);
    expect(p.last).toEqual({ at: 1000, right: 3, total: 5 });
    expect(p.recent).toEqual(qs.map((q) => q.id));
    const seen = Object.values(p.skills).reduce((n, s) => n + s.seen, 0);
    expect(seen).toBe(5);
    resetPracticeCache();
    expect(readPractice()).toEqual(p); // survives a reload
  });

  it('cleans what it reads from storage', () => {
    expect(cleanPractice('junk')).toEqual({ rounds: 0, recent: [], skills: {} });
    expect(cleanPractice({ rounds: -3, last: { at: 5, right: 9, total: 5 }, recent: [1, 'a'], skills: { roic: { seen: 2, right: 7 }, x: null } }))
      .toEqual({ rounds: 0, recent: ['a'], skills: { roic: { seen: 2, right: 2 } } });
  });
});
