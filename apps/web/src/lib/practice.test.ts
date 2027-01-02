import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { Report } from '@hb/shared';
import { localMoney, moneyLine } from './localMoney.ts';
import { demoKora, demoReport, demoTide } from '../api/demoData.ts';
import { FIT_MEANING, fitQuestions, kindsByRecency, buildRound, checkQuestions, cleanPractice, emptyPractice, isAbout, LEAD_QUESTIONS, leadQuestions, mergePractice, offerTodayPractice, questionsOn, samePractice, MIN_LEAD, type PracticeProgress, engineQuestions, gradeQuestions, gradeRule, MIN_ROUND, pairQuestions, readPractice, recordRound, resetPracticeCache, riskQuestions, rightAnswerLine, roundVerdict, yourAnswerLine, practiceKey, ROUND_SIZE, seeded, skillName, weakness, weakSkills } from './practice.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const nwnd = demoReport as Report;
const tide = demoTide as Report;
const right = (q: { options: { correct: boolean; text: string }[] }) => q.options.filter((o) => o.correct);

describe('companies that don’t report in dollars', () => {
  const drops = new URL('../../../../research/', import.meta.url);
  const real = readdirSync(drops)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: Report }[]).map((p) => p.pick));
  const all = (r: Report) => [...gradeQuestions(r), ...checkQuestions(r), ...riskQuestions(r, seeded(1)), ...engineQuestions(r), ...fitQuestions(r, seeded(1))];

  it('gives both amounts in the question and says why after the answer', () => {
    const cash = gradeQuestions(demoKora).find((q) => q.skill === 'netCash')!;
    expect(cash.prompt).toBe('KORA has $11M (about £8.5M) more cash than debt. For a 100‑bagger, is that…');
    expect(cash.money).toEqual({ line: 'KORA reports in British pounds (£): £10M is about $13M.', early: false });
  });

  it('says it before you pick when the answers use that money', () => {
    const risks = [1, 2, 3, 4, 5, 6].map((n) => riskQuestions(demoKora, seeded(n))[0]!);
    for (const q of risks) expect(q.money?.early ?? false).toBe(q.options.some((o) => o.text.includes('£')));
    expect(risks.some((q) => q.money?.early)).toBe(true);
  });

  it('no question on the real research uses other money without a word on it', () => {
    let noted = 0;
    for (const r of real) {
      const m = localMoney(r);
      for (const q of all(r)) {
        const needs = moneyLine([q.prompt, q.detail ?? '', ...q.options.flatMap((o) => [o.text, o.sub ?? ''])], m);
        expect(!!q.money, `${q.id}`).toBe(!!needs);
        if (q.money) noted++;
      }
    }
    expect(noted).toBeGreaterThan(80);
    for (const q of all(nwnd)) expect(q.money).toBeUndefined();
  });
});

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

describe('checklist questions', () => {
  it('asks only clear passes and fails a number decides, in step with the number’s rule', () => {
    const n = checkQuestions(nwnd);
    expect(n.map((q) => q.id).sort()).toEqual(['check:d1:highRoic', 'check:d1:ownerOperator', 'check:d1:smallCap'].map((x) => x.replace('d1', nwnd.id)).sort());
    const owner = checkQuestions(tide).find((q) => q.id.endsWith(':ownerOperator'))!;
    expect(owner.prompt).toBe('TIDE’s founders and bosses own 9.0% of the company. Does it pass “Founders run it and own a lot”?');
    expect(right(owner)[0]!.text).toBe('Doesn’t pass');
    expect(owner.rule).toBe('“Founders run it and own a lot” passes when founders and bosses own 15% or more — the same line as “Strong” for that number.');
    expect(owner.see).toMatchObject({ tab: 'story', focus: ['check-ownerOperator'] });
    expect(owner.skill).toBe('insiderOwnership'); // same skill as the number, so a round never asks it twice on TIDE
    // a pass the rule wouldn't give is skipped
    const odd = structuredClone(tide);
    odd.checklist = odd.checklist.map((c) => (c.key === 'ownerOperator' ? { ...c, status: 'pass' as const } : c));
    expect(checkQuestions(odd).some((q) => q.id.endsWith(':ownerOperator'))).toBe(false);
  });
});

describe('two-engine questions', () => {
  it('teaches compounding with the adding mistake as a wrong answer', () => {
    const c = engineQuestions(nwnd).find((q) => q.skill === 'compound')!;
    expect(c.options.map((o) => o.text)).toEqual(['About ×4.0', 'About ×14', 'About ×48']);
    expect(right(c)[0]!.text).toBe('About ×14');
    expect(c.see).toMatchObject({ tab: 'story', focus: ['engines'] });
    // too little growth to tell compounding from adding → no question
    expect(engineQuestions({ ...nwnd, twinEngines: { ...nwnd.twinEngines, earningsGrowthPct: 4 } }).some((q) => q.skill === 'compound')).toBe(false);
  });

  it('says whether the price investors pay helps, hurts or barely matters — and skips the grey zone', () => {
    const e2 = (r: Report) => engineQuestions(r).find((q) => q.skill === 'engine2');
    expect(right(e2(nwnd)!)[0]!.text).toBe('It helps'); // 26.7× → 35×
    expect(right(e2(tide)!)[0]!.text).toBe('It hurts'); // 29.4× → 25×
    expect(e2(tide)!.detail).toMatch(/takes away about 15%/);
    const at = (now: number, fair: number) => e2({ ...nwnd, twinEngines: { ...nwnd.twinEngines, multipleNow: now, multipleFair: fair } });
    expect(right(at(20, 21)!)[0]!.text).toBe('Barely changes it');
    expect(at(20, 22.5)).toBeUndefined(); // ×1.125 — neither clearly
    expect(at(0, 20)).toBeUndefined();
    expect(e2({ ...nwnd, twinEngines: { ...nwnd.twinEngines, multipleNow: null } })).toBeUndefined();
  });
});

describe('leaning on your misses', () => {
  it('scores how shaky a skill is', () => {
    expect(weakness(undefined)).toBe(0.5);
    expect(weakness({ seen: 3, right: 0 })).toBeGreaterThan(weakness({ seen: 1, right: 0 }));
    expect(weakness({ seen: 4, right: 4 })).toBeLessThan(0.5);
    expect(weakSkills({ roic: { seen: 3, right: 0 }, marketCap: { seen: 2, right: 2 }, risk: { seen: 1, right: 0 } })).toEqual(['roic', 'risk']);
    expect(skillName('revenueGrowth')).toBe('sales growth');
    expect(skillName('compound')).toBe('how growth compounds');
  });

  it('puts weak skills into the round more often', () => {
    let withWeak = 0, without = 0;
    for (let seed = 1; seed < 60; seed++) {
      if (buildRound([nwnd, tide], { rng: seeded(seed), skills: { shareCount: { seen: 4, right: 0 } } }).some((q) => q.skill === 'shareCount')) withWeak++;
      if (buildRound([nwnd, tide], { rng: seeded(seed) }).some((q) => q.skill === 'shareCount')) without++;
    }
    expect(withWeak).toBeGreaterThan(without);
    expect(withWeak).toBeGreaterThanOrEqual(50);
  });

  it('“practice what you missed” opens with those skills, on a fresh question when there is one', () => {
    const first = buildRound([nwnd, tide], { rng: seeded(4) });
    const missed = [first[0]!.skill, first[3]!.skill];
    const again = buildRound([nwnd, tide], { rng: seeded(9), focus: missed, recent: first.map((q) => q.id) });
    expect(again).toHaveLength(ROUND_SIZE);
    expect(again.slice(0, 2).map((q) => q.skill)).toEqual(missed);
    for (const q of again.slice(0, 2)) {
      const others = first.filter((f) => f.skill === q.skill);
      // a different question on the same skill whenever one exists
      expect(others.every((f) => f.id !== q.id) || q.kind === 'risk').toBe(true);
    }
  });
});

describe('reading the 100× fit', () => {
  it('asks what the number means — a profile match, never a forecast or a safety rating', () => {
    const [q] = fitQuestions(nwnd, seeded(3));
    expect(q!.id).toBe(`fit:${nwnd.id}:meaning`);
    expect(q!.skill).toBe('fit');
    expect(q!.prompt).toContain(nwnd.fitScore.toFixed(1));
    expect(right(q!).map((o) => o.text)).toEqual([FIT_MEANING.right]);
    expect(q!.options).toHaveLength(3);
    expect(q!.rule).toMatch(/not a forecast/);
    expect(q!.see).toMatchObject({ reportId: nwnd.id, focus: ['fit'] });
    expect(q!.answerLine).not.toMatch(/\b(buy|sell)\b/i);
  });

  it('asks which line holds it back: a fail before a line not proven yet, among two that pass', () => {
    const hold = fitQuestions(tide, seeded(5)).find((q) => q.id.includes(':hold:'))!;
    expect(hold.id).toBe(`fit:${tide.id}:hold:ownerOperator`); // fails; runway and valuation are only unclear
    expect(hold.options).toHaveLength(3);
    expect(hold.options.find((o) => o.correct)!.sub).toBe('Founder retired; managers own 9%.');
    expect(hold.options.filter((o) => !o.correct).every((o) => tide.checklist.find((c) => c.label === o.text)?.status === 'pass')).toBe(true);
    expect(hold.see).toMatchObject({ tab: 'story', focus: ['check-ownerOperator'] });
    expect(yourAnswerLine(hold, hold.options.findIndex((o) => !o.correct))).toBe('You picked a line that lifts it');
    // NWND fails nothing: its hold is a line not proven yet (moat or valuation).
    const n = fitQuestions(nwnd, seeded(5)).find((q) => q.id.includes(':hold:'))!;
    expect(['moat', 'valuation'].some((k) => n.id.endsWith(k))).toBe(true);
  });

  it('skips the hold question when nothing holds it back', () => {
    const all = structuredClone(nwnd);
    all.checklist = all.checklist.map((c) => ({ ...c, status: 'pass' as const }));
    expect(fitQuestions(all).map((q) => q.id)).toEqual([`fit:${nwnd.id}:meaning`]);
  });

  it('rounds bring back the kind you haven’t met lately', () => {
    expect(kindsByRecency(['grade', 'pair', 'check', 'risk', 'engines', 'fit'], [])).toEqual(['grade', 'pair', 'check', 'risk', 'engines', 'fit']);
    expect(kindsByRecency(['grade', 'pair', 'check', 'risk', 'engines', 'fit'], ['grade:a:roic', 'pair:a+b:roic', 'check:a:moat', 'risk:a:0', 'compound:a']))
      .toEqual(['fit', 'grade', 'pair', 'check', 'risk', 'engines']);
    const first = buildRound([nwnd, tide], { rng: seeded(2) });
    expect(first.some((q) => q.kind === 'fit')).toBe(false);
    const next = buildRound([nwnd, tide], { rng: seeded(2), recent: first.map((q) => q.id) });
    expect(next.some((q) => q.kind === 'fit')).toBe(true);
    expect(skillName('fit')).toBe('reading the 100× fit');
  });
});

describe('a round', () => {
  it('mixes kinds, never repeats a number on a company, and avoids two “Strong” answers in a row', () => {
    for (let seed = 1; seed < 40; seed++) {
      const qs = buildRound([nwnd, tide], { rng: seeded(seed) });
      expect(qs).toHaveLength(ROUND_SIZE);
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
      expect(new Set(qs.map((q) => `${q.see.reportId}:${q.skill}`)).size).toBe(qs.length);
      expect(new Set(qs.map((q) => q.kind))).toEqual(new Set(['grade', 'pair', 'check', 'risk', 'engines']));
      const g = qs.filter((q) => q.kind === 'grade').map((q) => right(q)[0]!.text);
      for (let i = 1; i < g.length; i++) expect(g[i]).not.toBe(g[i - 1]);
      for (let i = 1; i < qs.length; i++) expect(qs[i]!.kind).not.toBe(qs[i - 1]!.kind);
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

  it('puts the right answer into a readable sentence', () => {
    expect(['Strong', 'Passes', 'Doesn’t pass', 'It hurts', 'Barely changes it', 'About ×14', 'TIDE'].map(rightAnswerLine))
      .toEqual(['it’s Strong', 'it passes', 'it doesn’t pass', 'it hurts', 'it barely changes your return', 'it’s about ×14', 'it’s TIDE']);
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

describe('practice on today’s pick', () => {
  it('opens with up to three questions on that report — different kinds and skills — then mixes in the others', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const qs = buildRound([nwnd, tide], { lead: tide.id, rng: seeded(seed) });
      expect(qs).toHaveLength(ROUND_SIZE);
      const head = qs.slice(0, LEAD_QUESTIONS);
      for (const q of head) expect(isAbout(q, tide.id)).toBe(true);
      expect(new Set(head.map((q) => q.skill)).size).toBe(head.length);
      expect(new Set(head.map((q) => q.kind)).size).toBe(head.length);
      expect(qs.slice(LEAD_QUESTIONS).some((q) => isAbout(q, nwnd.id))).toBe(true);
    }
  });

  it('opens with exactly what the Today card promised, whatever else is in the pool', () => {
    const progress = { recent: ['x1', 'x2'], skills: { roic: { seen: 4, right: 0 } } };
    const promised = leadQuestions(tide, progress).map((q) => q.id);
    expect(promised.length).toBeGreaterThanOrEqual(2);
    for (const seed of [1, 9, 42]) {
      const qs = buildRound([nwnd, tide], { ...progress, lead: tide.id, rng: seeded(seed) });
      expect(qs.slice(0, promised.length).map((q) => q.id)).toEqual(promised);
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    }
    // After another round, the opening can move on
    expect(leadQuestions(tide, { recent: [...progress.recent, ...promised] }).map((q) => q.id)).not.toEqual(promised);
  });

  it('brings today’s pick into the round even when it is older than the newest eight', () => {
    const many = Array.from({ length: 9 }, (_, n) => ({ ...structuredClone(nwnd), id: `n${n}` }));
    const qs = buildRound([...many, tide], { lead: tide.id, rng: seeded(7) });
    expect(isAbout(qs[0]!, tide.id)).toBe(true);
  });

  it('knows a pair is about both of its companies', () => {
    const pair = pairQuestions(nwnd, tide)[0]!;
    expect(isAbout(pair, nwnd.id)).toBe(true);
    expect(isAbout(pair, tide.id)).toBe(true);
    expect(isAbout(gradeQuestions(nwnd)[0]!, tide.id)).toBe(false);
  });

  it('remembers which pick was practised', () => {
    const qs = buildRound([nwnd, tide], { lead: nwnd.id, rng: seeded(3) });
    expect(recordRound(qs, qs.map(() => true), 10, nwnd.id).lastLead).toBe(nwnd.id);
    expect(recordRound(qs, qs.map(() => true), 20).lastLead).toBe(nwnd.id); // an ordinary round keeps it
    resetPracticeCache();
    expect(readPractice().lastLead).toBe(nwnd.id);
  });

  it('offers it once per pick, to course finishers or people who have practised', () => {
    const none: PracticeProgress = { rounds: 0, recent: [], skills: {} };
    const base = { reportId: nwnd.id, questions: questionsOn(nwnd), courseDone: true, progress: none, skipped: null };
    expect(questionsOn(nwnd)).toBeGreaterThanOrEqual(MIN_LEAD);
    expect(offerTodayPractice(base)).toBe(true);
    expect(offerTodayPractice({ ...base, courseDone: false })).toBe(false);
    expect(offerTodayPractice({ ...base, courseDone: false, progress: { ...none, rounds: 2 } })).toBe(true);
    expect(offerTodayPractice({ ...base, progress: { ...none, rounds: 1, lastLead: nwnd.id } })).toBe(false);
    expect(offerTodayPractice({ ...base, progress: { ...none, rounds: 1, lastLead: 'yesterday' } })).toBe(true);
    expect(offerTodayPractice({ ...base, skipped: nwnd.id })).toBe(false);
    expect(offerTodayPractice({ ...base, questions: 1 })).toBe(false);
    expect(offerTodayPractice({ ...base, reportId: undefined })).toBe(false);
  });
});

describe('merging practice from two devices', () => {
  const phone: PracticeProgress = { rounds: 3, last: { at: 300, right: 4, total: 5 }, recent: ['a', 'b', 'c'], skills: { roic: { seen: 3, right: 1 }, risk: { seen: 1, right: 1 } }, lastLead: 'p2' };
  const laptop: PracticeProgress = { rounds: 2, last: { at: 200, right: 2, total: 5 }, recent: ['b', 'x'], skills: { roic: { seen: 2, right: 2 }, marketCap: { seen: 2, right: 0 } }, lastLead: 'p1' };

  it('keeps everything played on either, newest round leading', () => {
    const m = mergePractice(laptop, phone);
    expect(m.rounds).toBe(3);
    expect(m.last).toEqual(phone.last);
    expect(m.lastLead).toBe('p2');
    expect(m.recent).toEqual(['x', 'a', 'b', 'c']);
    expect(m.skills).toEqual({ roic: { seen: 3, right: 1 }, risk: { seen: 1, right: 1 }, marketCap: { seen: 2, right: 0 } });
  });

  it('gives the same result in either order, and merging again changes nothing', () => {
    const m = mergePractice(laptop, phone);
    expect(samePractice(m, mergePractice(phone, laptop))).toBe(true);
    expect(samePractice(mergePractice(m, phone), m)).toBe(true);
    expect(samePractice(mergePractice(m, laptop), m)).toBe(true);
  });

  it('an empty copy adds nothing', () => {
    const none = cleanPractice(null);
    expect(emptyPractice(none)).toBe(true);
    expect(samePractice(mergePractice(none, phone), phone)).toBe(true);
    expect(samePractice(mergePractice(phone, none), phone)).toBe(true);
  });

  it('reads a saved last pick and ignores a broken one', () => {
    expect(cleanPractice({ lastLead: 'r1' }).lastLead).toBe('r1');
    expect(cleanPractice({ lastLead: 42 }).lastLead).toBeUndefined();
  });
});

describe('polish: what you said, keyboard', () => {
  it('names a wrong pick on the results, and nothing for a right one', () => {
    const g = gradeQuestions(demoReport)[0]!;
    const right = g.options.findIndex((o) => o.correct);
    const wrong = g.options.findIndex((o) => !o.correct);
    expect(yourAnswerLine(g, right)).toBeUndefined();
    expect(yourAnswerLine(g, null)).toBeUndefined();
    expect(yourAnswerLine(g, wrong)).toBe(`You said ${g.options[wrong]!.text}`);
    const r = riskQuestions(demoReport, seeded(1))[0]!;
    expect(yourAnswerLine(r, r.options.findIndex((o) => !o.correct))).toBe('You picked a reason it could win');
    const p = pairQuestions(demoReport, demoTide)[0]!;
    const pw = p.options.findIndex((o) => !o.correct);
    expect(yourAnswerLine(p, pw)).toBe(`You picked ${p.options[pw]!.text}`);
    const c = engineQuestions(demoReport).find((q) => q.skill === 'compound')!;
    expect(yourAnswerLine(c, c.options.findIndex((o) => !o.correct))).toMatch(/^You said about ×/);
  });

  it('A/B/C or 1/2/3 pick, Enter moves on only after answering, modifiers and typing are left alone', () => {
    expect(practiceKey({ key: 'b' }, 3, false, false)).toEqual({ pick: 1 });
    expect(practiceKey({ key: 'C' }, 3, false, false)).toEqual({ pick: 2 });
    expect(practiceKey({ key: '1' }, 2, false, true)).toEqual({ pick: 0 });
    expect(practiceKey({ key: 'c' }, 2, false, false)).toBeNull(); // only two answers
    expect(practiceKey({ key: 'a' }, 3, true, true)).toBeNull(); // the first answer counts
    expect(practiceKey({ key: 'a', metaKey: true }, 3, false, false)).toBeNull();
    expect(practiceKey({ key: 'Enter' }, 3, false, true)).toBeNull();
    expect(practiceKey({ key: 'Enter' }, 3, true, true)).toBe('next');
    expect(practiceKey({ key: 'Enter' }, 3, true, false)).toBeNull(); // a focused link or button does its own thing
  });

  it('engine 2 asks about the price moving, not "if that happens"', () => {
    const q = engineQuestions(demoReport).find((x) => x.skill === 'engine2');
    if (q) expect(q.prompt).toMatch(/If the price moves there/);
  });
});
