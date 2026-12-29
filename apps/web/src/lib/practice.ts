import { METRIC_META, type Grade, type Metric, type MetricKey, type Report } from '@hb/shared';
import { gradeMetric } from '@hb/shared/grading';
import { useSyncExternalStore } from 'react';
import { BENCHMARKS } from './benchmark.ts';
import { fitBand, fitDrivers } from './fitExplain.ts';
import { times } from './twinEngines.ts';
import { formatValue, gradeLabel } from './format.ts';
import { localMoney, localValue, moneyLine } from './localMoney.ts';
import { storage } from './storage.ts';

/*
 * "Practice with real research": short rounds of questions built from the reports Claude wrote for you.
 * Six kinds — is this number strong (grade), which of two looks better for a 100-bagger (pair), which line is a
 * reason it could fail (risk), does it pass a checklist line (check), the two engines (engines: how growth
 * compounds, and whether the price investors pay helps or hurts), and reading the 100× fit score (fit). Rounds lean toward the skills you miss most.
 * Pure question building + a small progress store.
 */

export type PracticeKind = 'grade' | 'pair' | 'risk' | 'check' | 'engines' | 'fit';
/** What a question trains: a metric key, "risk", or one of the two-engine ideas. */
export type PracticeSkill = MetricKey | 'risk' | 'compound' | 'engine2' | 'fit';

export interface PracticeOption {
  text: string;
  /** A second line under the option (e.g. the number), optional. */
  sub?: string;
  correct: boolean;
}

/** Where "see it in the research" goes after the round. */
export interface PracticeSee { reportId: string; ticker: string; tab: 'numbers' | 'risks' | 'story'; focus?: string[] }

export interface PracticeQuestion {
  /** Stable id: same question on the same research → same id (used to avoid repeats). */
  id: string;
  kind: PracticeKind;
  /** What the question trains (results per skill decide what the next rounds lean on). */
  skill: PracticeSkill;
  eyebrow: string;
  prompt: string;
  /** Grade questions: the research's number, for the "how it measures up" ruler after answering. */
  metric?: Metric;
  options: PracticeOption[];
  /** The rule of thumb behind the answer — shown after answering and on the results. */
  rule: string;
  /** One line about this company from the research, shown after answering. */
  detail?: string;
  /** Short line for the results list, e.g. "NWND company size: Strong". */
  recap: string;
  see: PracticeSee;
  /** Investing-words entry to read more. */
  term?: string;
  /** "Not quite — <this>." when the right answer doesn't read well inside a sentence on its own. */
  answerLine?: string;
  /**
   * A company that doesn't report in dollars: whose money the £ or € is, and what it's worth. `early` when the
   * answers you choose from already use it, so it's needed before you pick.
   */
  money?: { line: string; early: boolean };
}

export const ROUND_SIZE = 5;

/** Metrics a "strong, okay or weak?" question can ask about (free cash flow needs its history to grade). */
const GRADE_KEYS = new Set<MetricKey>(['revenueGrowth', 'roic', 'grossMargin', 'netCash', 'shareCount', 'insiderOwnership', 'marketCap', 'priceToFcf', 'peRatio']);

/** The plain rules from the report's "How it measures up" (same thresholds as `gradeMetric`). */
export function gradeRule(key: MetricKey): string {
  return BENCHMARKS[key].bands.map((b) => `${gradeLabel[b.grade]}: ${b.text.replace(/^./, (c) => c.toLowerCase())}`).join(' · ');
}

/** For "which looks better": does a higher number win, and why. */
const PAIR_RULES: Partial<Record<MetricKey, { higher: boolean; why: string; ask: string }>> = {
  revenueGrowth: { higher: true, ask: 'sales growth', why: 'Higher is better: the business has to get many times bigger before the stock can.' },
  roic: { higher: true, ask: 'return on capital', why: 'Higher is better: more profit from every dollar it reinvests — the compounding engine.' },
  grossMargin: { higher: true, ask: 'gross margin', why: 'Higher is better: it usually means customers really want the product.' },
  netCash: { higher: true, ask: 'cash minus debt', why: 'Higher is better: more cash than debt means it can get through bad years.' },
  shareCount: { higher: false, ask: 'new shares each year', why: 'Lower is better: fewer new shares means your slice of the company isn’t shrinking.' },
  insiderOwnership: { higher: true, ask: 'how much the bosses own', why: 'Higher is better: bosses who own a lot win and lose together with you.' },
  marketCap: { higher: false, ask: 'company size', why: 'Smaller is better here: a small company has far more room to grow 100×.' },
  priceToFcf: { higher: false, ask: 'price vs. free cash flow', why: 'Lower is better: you pay fewer years of cash flow for the business.' },
  peRatio: { higher: false, ask: 'price vs. profit (P/E)', why: 'Lower is better: you pay fewer years of profit for the business.' },
};

/** Adds the currency note to every question on this report whose words use the company's own money. */
function withMoney(r: Report, qs: PracticeQuestion[]): PracticeQuestion[] {
  const m = localMoney(r);
  if (!m) return qs;
  return qs.map((q) => {
    const answers = q.options.flatMap((o) => [o.text, o.sub ?? '']);
    const line = moneyLine([q.prompt, ...answers, q.detail ?? ''], m, r.ticker);
    return line ? { ...q, money: { line, early: moneyLine(answers, m) !== null } } : q;
  });
}

/** "<TICKER> …" — the number in a sentence a beginner can read, also in the company's own money when that isn't dollars. */
function gradePrompt(r: Report, metric: Metric): string {
  const { key } = metric, { ticker } = r, value = metric.value!;
  const own = localValue(metric, localMoney(r))?.replace('−', '');
  const also = own ? ` (about ${own})` : '';
  const v = formatValue(value, METRIC_META[key].unit);
  switch (key) {
    case 'revenueGrowth': return `${ticker}’s sales grew ${v} a year.`;
    case 'roic': return `${ticker} earns ${v} a year on the money it puts into the business.`;
    case 'grossMargin': return `${ticker} keeps ${v} of each sale after the direct cost of making it.`;
    case 'netCash': return value >= 0 ? `${ticker} has ${v}${also} more cash than debt.` : `${ticker} owes ${formatValue(-value, 'usd')}${also} more than it holds in cash.`;
    case 'shareCount': return value < 0 ? `${ticker} buys back ${formatValue(-value, 'pct')} of its shares every year.` : `${ticker} adds ${v} more shares every year.`;
    case 'insiderOwnership': return `${ticker}’s founders and bosses own ${v} of the company.`;
    case 'marketCap': return `${ticker} is worth ${v}${also} in total.`;
    case 'priceToFcf': return `${ticker}’s price is ${v} its yearly free cash flow.`;
    case 'peRatio': return `${ticker}’s price is ${v} its yearly profit.`;
    default: return `${ticker}: ${METRIC_META[key].label} ${v}.`;
  }
}

const GRADES: Grade[] = ['good', 'ok', 'bad'];
const fcfCtx = (r: Report) => {
  const fcf = r.sections.flatMap((s) => s.metrics).find((m) => m.key === 'freeCashFlow');
  return { freeCashFlow: fcf ? { value: fcf.value, series: fcf.series } : undefined };
};
const metricsOf = (r: Report) => r.sections.flatMap((s) => s.metrics);
const firstSentence = (s: string) => (/^.*?[.!?](\s|$)/.exec(s.trim())?.[0] ?? s).trim();

/** "Is this number strong, okay or weak?" — only where the research's grade matches the plain rule. */
export function gradeQuestions(r: Report): PracticeQuestion[] {
  const ctx = fcfCtx(r);
  return withMoney(r, metricsOf(r).flatMap((m) => {
    if (!GRADE_KEYS.has(m.key) || m.value === null || !Number.isFinite(m.value)) return [];
    if (gradeMetric(m.key, m.value, ctx) !== m.grade) return []; // the rule wouldn't explain the answer
    const label = METRIC_META[m.key].label;
    return [{
      id: `grade:${r.id}:${m.key}`,
      kind: 'grade' as const,
      skill: m.key,
      eyebrow: `${r.ticker} · ${label}`,
      prompt: `${gradePrompt(r, m)} For a 100‑bagger, is that…`,
      options: GRADES.map((g) => ({ text: gradeLabel[g], correct: g === m.grade })),
      rule: gradeRule(m.key),
      metric: m,
      detail: m.explain ? firstSentence(m.explain) : undefined,
      recap: `${r.ticker} ${label.toLowerCase()}: ${gradeLabel[m.grade]}`,
      see: { reportId: r.id, ticker: r.ticker, tab: 'numbers', focus: [m.key] },
      term: m.key,
    }];
  }));
}

/** "Which looks better for a 100-bagger?" — two companies, one number, a clear winner. */
export function pairQuestions(a: Report, b: Report): PracticeQuestion[] {
  const mb = new Map(metricsOf(b).map((m) => [m.key, m]));
  return metricsOf(a).flatMap((x) => {
    const y = mb.get(x.key);
    const rule = PAIR_RULES[x.key];
    if (!rule || !y || x.value === null || y.value === null || !Number.isFinite(x.value) || !Number.isFinite(y.value)) return [];
    const gap = Math.abs(x.value - y.value) / Math.max(Math.abs(x.value), Math.abs(y.value), 1e-9);
    if (x.grade === y.grade && gap < 0.3) return []; // too close to call — not a fair question
    if (x.value === y.value) return [];
    const aWins = rule.higher ? x.value > y.value : x.value < y.value;
    const win = aWins ? a : b;
    const label = METRIC_META[x.key].label;
    const fmt = (v: number) => formatValue(v, x.unit);
    return [{
      id: `pair:${[a.id, b.id].sort().join('+')}:${x.key}`,
      kind: 'pair' as const,
      skill: x.key,
      eyebrow: `${a.ticker} vs ${b.ticker} · ${label}`,
      prompt: `Looking only at ${rule.ask}, which looks better for a 100‑bagger?`,
      options: [
        { text: a.ticker, sub: `${label}: ${fmt(x.value)}`, correct: aWins },
        { text: b.ticker, sub: `${label}: ${fmt(y.value)}`, correct: !aWins },
      ],
      rule: rule.why,
      recap: `${label}: ${win.ticker} looks better (${fmt(aWins ? x.value : y.value)} vs ${fmt(aWins ? y.value : x.value)})`,
      see: { reportId: win.id, ticker: win.ticker, tab: 'numbers', focus: [x.key] },
      term: x.key,
    }];
  });
}

/** "Which of these is a reason it could fail?" — one line from the bear case among two from the bull case. */
export function riskQuestions(r: Report, rng: () => number = Math.random): PracticeQuestion[] {
  const bears = r.bear.map((s) => s.trim()).filter(Boolean);
  const bulls = r.bull.map((s) => s.trim()).filter(Boolean);
  if (!bears.length || bulls.length < 2) return [];
  const bear = pick(bears, rng);
  const two = shuffle(bulls, rng).slice(0, 2);
  return withMoney(r, [{
    id: `risk:${r.id}:${bears.indexOf(bear)}`,
    kind: 'risk',
    skill: 'risk',
    eyebrow: `${r.ticker} · Why it could fail`,
    prompt: `Which of these is a reason ${r.ticker} could fail?`,
    options: shuffle([{ text: bear, correct: true }, ...two.map((t) => ({ text: t, correct: false }))], rng),
    rule: 'Every pick has a “why it could fail” list next to the reasons it could win. Read both before you decide — the upbeat lines are only half the story.',
    recap: `Why ${r.ticker} could fail: ${bear.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`,
    see: { reportId: r.id, ticker: r.ticker, tab: 'risks' },
    term: 'thesis',
  }]);
}

/** The right answer to "what does the 100× fit tell you?" — and the two readings beginners fall for. */
export const FIT_MEANING = {
  right: 'How closely it looks like the biggest winners did before they grew',
  wrong: ['How much Claude expects the price to rise', 'How safe it is to buy now'],
} as const;

/**
 * Reading the 100× fit score:
 * - meaning: "TIDE's fit is 7.8 — what does that tell you?" (a profile match, not a forecast or a safety rating);
 * - hold: "which of these holds TIDE's fit back?" — one line that fails or isn't proven yet, among two that pass,
 *   each shown with the research's own words.
 */
export function fitQuestions(r: Report, rng: () => number = Math.random): PracticeQuestion[] {
  if (!Number.isFinite(r.fitScore)) return [];
  const score = (Math.round(r.fitScore * 10) / 10).toFixed(1);
  const band = fitBand(r.fitScore);
  const out: PracticeQuestion[] = [{
    id: `fit:${r.id}:meaning`,
    kind: 'fit',
    skill: 'fit',
    eyebrow: `${r.ticker} · Reading the 100× fit`,
    prompt: `${r.ticker}’s 100× fit is ${score} out of 10. What does that number tell you?`,
    options: shuffle([
      { text: FIT_MEANING.right, correct: true },
      ...FIT_MEANING.wrong.map((text) => ({ text, correct: false })),
    ], rng),
    rule: 'The 100× fit is Claude’s judgement of how much of the 100-bagger profile is there: small, growing, earning a lot on its money, run by owners, at a sensible price. It’s not a forecast or a price target, and a high score is not a reason to buy on its own.',
    detail: `${score} is ${band.label.toLowerCase()}. ${band.line}`,
    recap: `${r.ticker}’s ${score}: how closely it fits the profile — not a forecast`,
    see: { reportId: r.id, ticker: r.ticker, tab: 'story', focus: ['fit'] },
    term: 'fit-score',
    answerLine: 'it says how closely it fits the profile, not where the price goes',
  }];

  // Checklist lines only: their notes are short and in plain words. A clear fail first, else one not proven yet.
  const d = fitDrivers(r);
  const lifts = d.lifts.filter((x) => x.kind === 'check' && x.detail.trim());
  const holds = d.holds.filter((x) => x.kind === 'check' && x.detail.trim());
  const hold = holds.find((x) => x.tone === 'bad') ?? holds[0];
  if (hold && lifts.length >= 2) {
    const two = shuffle(lifts, rng).slice(0, 2);
    out.push({
      id: `fit:${r.id}:hold:${hold.key}`,
      kind: 'fit',
      skill: 'fit',
      eyebrow: `${r.ticker} · Reading the 100× fit`,
      prompt: `${r.ticker}’s 100× fit is ${score}. Going by the research’s notes, which of these holds it back?`,
      options: shuffle([hold, ...two].map((x) => ({ text: x.label, sub: x.detail.trim(), correct: x === hold })), rng),
      rule: 'The score rests on the checklist and the numbers: lines that pass lift it, ones that fail or aren’t proven yet hold it back. Tap the ring on any report to see both lists.',
      detail: `“${hold.label}”: ${hold.status.toLowerCase()} — ${hold.detail.trim()}`,
      recap: `What holds ${r.ticker} back: “${hold.label}” (${hold.status.toLowerCase()})`,
      see: { reportId: r.id, ticker: r.ticker, tab: hold.tab, focus: [hold.focus] },
      term: 'fit-score',
      answerLine: `it’s “${hold.label}” — ${hold.status.toLowerCase()}`,
    });
  }
  return withMoney(r, out);
}

/** Checklist lines a single number decides — the same "Strong" line as the number's own rule. */
const CHECK_METRIC: Record<string, MetricKey> = { smallCap: 'marketCap', highRoic: 'roic', ownerOperator: 'insiderOwnership', valuation: 'priceToFcf' };
/** When each of those lines passes, in words (thresholds = the "Strong" band in benchmark.ts). */
const CHECK_WHEN: Record<string, string> = {
  smallCap: 'the whole company is worth under $1B',
  highRoic: 'it earns 15% or more a year on the money it puts in',
  ownerOperator: 'founders and bosses own 15% or more',
  valuation: 'the price is 20× its yearly free cash flow or less',
};
const CHECK_PASS = 'Passes', CHECK_FAIL = 'Doesn’t pass';

/**
 * "Does it pass this checklist line?" — the number behind a line of the 100-bagger checklist. Only asked where the
 * research gave a clear pass or fail and it agrees with the plain rule (passes = the number is Strong).
 */
export function checkQuestions(r: Report): PracticeQuestion[] {
  const ctx = fcfCtx(r);
  const ms = new Map(metricsOf(r).map((m) => [m.key, m]));
  return withMoney(r, r.checklist.flatMap((c) => {
    const key = CHECK_METRIC[c.key];
    const m = key ? ms.get(key) : undefined;
    if (!key || !m || m.value === null || !Number.isFinite(m.value) || (c.status !== 'pass' && c.status !== 'fail')) return [];
    const strong = gradeMetric(key, m.value, ctx) === 'good';
    if (strong !== (c.status === 'pass') || strong !== (m.grade === 'good')) return []; // the rule wouldn't explain it
    const passes = c.status === 'pass';
    return [{
      id: `check:${r.id}:${c.key}`,
      kind: 'check' as const,
      skill: key,
      eyebrow: `${r.ticker} · The 100‑bagger checklist`,
      prompt: `${gradePrompt(r, m)} Does it pass “${c.label}”?`,
      options: [
        { text: CHECK_PASS, correct: passes },
        { text: CHECK_FAIL, correct: !passes },
      ],
      metric: m,
      rule: `“${c.label}” passes when ${CHECK_WHEN[c.key]} — the same line as “Strong” for that number.`,
      detail: c.note.trim() || undefined,
      recap: `${r.ticker} — “${c.label}”: ${passes ? 'passes' : 'doesn’t pass'}`,
      see: { reportId: r.id, ticker: r.ticker, tab: 'story', focus: [`check-${c.key}`] },
      term: 'checklist',
    }];
  }));
}

/** Years used for the "how growth compounds" question — long enough to show it, short enough to picture. */
export const COMPOUND_YEARS = 10;
/** Engine 2 counts as helping or hurting beyond these; questions in the grey zone between are skipped. */
const ENGINE2_HELPS = 1.15, ENGINE2_HURTS = 0.87, ENGINE2_FLAT = 0.08;
export const ENGINE2_ANSWERS = ['It helps', 'It hurts', 'Barely changes it'] as const;

/**
 * The two engines, from the research's own rough math:
 * - compound: "profits grow 30% a year for 10 years — about how many times bigger?" (≈14×, not the 4× that
 *   adding 30% ten times suggests);
 * - engine2: "investors pay 27× profit today, the research thinks 35× is fair — does that help or hurt?"
 */
export function engineQuestions(r: Report): PracticeQuestion[] {
  const t = r.twinEngines;
  const out: PracticeQuestion[] = [];
  const see: PracticeSee = { reportId: r.id, ticker: r.ticker, tab: 'story', focus: ['engines'] };
  const g = t.earningsGrowthPct;
  if (g !== null && Number.isFinite(g) && g >= 8 && g <= 45) {
    const y = COMPOUND_YEARS;
    const real = Math.pow(1 + g / 100, y);
    const added = 1 + (g / 100) * y; // the common mistake: adding instead of compounding
    const over = real * real / added; // as far above as the mistake is below
    if (real / added >= 1.5) {
      const pct = `${Math.round(g)}%`;
      out.push({
        id: `compound:${r.id}`,
        kind: 'engines',
        skill: 'compound',
        eyebrow: `${r.ticker} · Engine 1: growing profits`,
        prompt: `The research’s rough math has ${r.ticker}’s profits growing about ${pct} a year. Kept up for ${y} years, they’d be about how many times bigger?`,
        options: [added, real, over].map((v) => ({ text: `About ${times(v)}`, correct: v === real })),
        rule: `Growth compounds: each year’s ${pct} builds on the last, so ${y} years makes about ${times(real)} — not the ${times(added)} you get by adding ${pct} ten times. That’s engine 1, and why years of steady growth matter most.`,
        recap: `${pct} a year for ${y} years ≈ ${times(real)} bigger profits`,
        see,
        term: 'compounding',
      });
    }
  }
  const now = t.multipleNow, fair = t.multipleFair;
  if (now && fair && now > 0 && fair > 0 && Number.isFinite(now) && Number.isFinite(fair)) {
    const ch = fair / now;
    const answer = ch >= ENGINE2_HELPS ? 0 : ch <= ENGINE2_HURTS ? 1 : Math.abs(ch - 1) <= ENGINE2_FLAT ? 2 : -1;
    if (answer >= 0) {
      const x = (v: number) => `${v.toFixed(v < 10 ? 1 : 0).replace(/\.0$/, '')}×`;
      out.push({
        id: `engine2:${r.id}`,
        kind: 'engines',
        skill: 'engine2',
        eyebrow: `${r.ticker} · Engine 2: the price investors pay`,
        prompt: `Investors pay about ${x(now)} ${r.ticker}’s yearly profit today. The research thinks ${x(fair)} would be fair. If the price moves there, what does that do to your return?`,
        options: ENGINE2_ANSWERS.map((text, i) => ({ text, correct: i === answer })),
        rule: 'Engine 2 is what investors pay for each dollar of profit. Paying more later multiplies your return; paying less eats into it — even if the business does well.',
        detail: answer === 0 ? `From ${x(now)} to ${x(fair)} adds about ${times(ch)} on top of what the business itself does.`
          : answer === 1 ? `From ${x(now)} to ${x(fair)} takes away about ${Math.round((1 - ch) * 100)}% — the business has to make up for it.`
            : `From ${x(now)} to ${x(fair)} is about the same — almost all of the return would have to come from the business growing.`,
        recap: `${r.ticker}: ${x(now)} → ${x(fair)} — engine 2 ${answer === 0 ? 'helps' : answer === 1 ? 'hurts' : 'barely changes it'}`,
        see,
        term: 'twin-engines',
      });
    }
  }
  return out;
}

/** How shaky a skill is, 0–1, from first-try results (smoothed so one miss doesn't dominate). */
export function weakness(s: { seen: number; right: number } | undefined): number {
  if (!s || s.seen <= 0) return 0.5;
  return (s.seen - s.right + 1) / (s.seen + 2);
}

/** The skills to lean on next: missed more often than not lately, weakest first. */
export function weakSkills(skills: PracticeProgress['skills']): string[] {
  return Object.entries(skills)
    .filter(([, s]) => s.seen > 0 && weakness(s) > 0.5)
    .sort((a, b) => weakness(b[1]) - weakness(a[1]) || b[1].seen - a[1].seen)
    .map(([k]) => k);
}

/** Plain name of a skill for the Learn card ("company size", "how growth compounds"). */
export function skillName(skill: string): string {
  if (skill === 'risk') return 'spotting the risks';
  if (skill === 'compound') return 'how growth compounds';
  if (skill === 'engine2') return 'the price investors pay';
  if (skill === 'fit') return 'reading the 100× fit';
  const m = (METRIC_META as Record<string, { label: string } | undefined>)[skill];
  return m ? m.label.replace(/ \/ yr$/, '').toLowerCase() : skill;
}

export interface RoundOptions {
  size?: number;
  /** Ids asked lately: they come last. */
  recent?: string[];
  /** First-try results per skill: weaker skills come first within each kind. */
  skills?: PracticeProgress['skills'];
  /** "Practice your misses": these skills go first (on a different question when there is one). */
  focus?: string[];
  /** "Practice on today's pick": the round opens with up to LEAD_QUESTIONS questions on this report. */
  lead?: string;
  rng?: () => number;
}

/** How many questions a "today's pick" round asks on that pick before mixing in your other research. */
export const LEAD_QUESTIONS = 3;

/** A small stable number from a string (so the same pick + the same progress → the same opening questions). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The questions a "today's pick" round opens with: up to `size` on that report alone — different kinds and skills,
 * numbers first, not seen lately, shakier skills first. Deterministic for the same report and progress, so the
 * Today card can say what the round will ask about and the round then asks exactly that.
 */
export function leadQuestions(r: Report, opts: { recent?: string[]; skills?: PracticeProgress['skills']; size?: number } = {}): PracticeQuestion[] {
  const { recent = [], skills = {}, size = LEAD_QUESTIONS } = opts;
  const rng = seeded(hash(`${r.id}|${recent.length}|${recent[recent.length - 1] ?? ''}`));
  const seen = new Set(recent);
  const out: PracticeQuestion[] = [];
  const kinds: [PracticeKind, PracticeQuestion[]][] = [
    ['grade', gradeQuestions(r)], ['check', checkQuestions(r)], ['engines', engineQuestions(r)], ['risk', riskQuestions(r, rng)],
  ];
  for (const [, qs] of kinds) {
    if (out.length >= size) break;
    const pick = shuffle(qs, rng)
      .filter((q) => !out.some((o) => o.skill === q.skill))
      .map((q, n) => ({ q, n, s: seen.has(q.id) ? 1 : 0, w: weakness(skills[q.skill]) > 0.5 ? 0 : 1 }))
      .sort((a, b) => a.s - b.s || a.w - b.w || a.n - b.n)[0];
    if (pick) out.push(pick.q);
  }
  return out;
}

/** Is this question about that report? (A pair is about both of its companies.) */
export function isAbout(q: PracticeQuestion, reportId: string): boolean {
  if (q.see.reportId === reportId) return true;
  if (q.kind !== 'pair') return false;
  const ids = q.id.slice('pair:'.length, q.id.lastIndexOf(':'));
  return ids.split('+').includes(reportId);
}

/**
 * One round: up to `size` questions from these reports, mixing kinds, skipping the ones in `recent` when there are
 * enough others, leaning toward weak skills, and not asking about the same number twice in a round.
 */
export function buildRound(reports: Report[], opts: RoundOptions = {}): PracticeQuestion[] {
  const { size = ROUND_SIZE, recent = [], skills = {}, focus = [], lead, rng = Math.random } = opts;
  // Today's pick may be older than the newest 8 (or not in the list yet): it always joins the pool.
  const leadReport = lead ? reports.find((r) => r.id === lead) : undefined;
  const pool = leadReport ? [leadReport, ...reports.filter((r) => r !== leadReport).slice(0, 7)] : reports.slice(0, 8);
  const seen = new Set(recent);
  // Order inside each kind: not seen lately first, then shakier skills first; shuffled within equals.
  const order = (qs: PracticeQuestion[]) => shuffle(qs, rng)
    .map((q, n) => ({ q, n, s: seen.has(q.id) ? 1 : 0, w: weakness(skills[q.skill]) > 0.5 ? 0 : 1 }))
    .sort((a, b) => a.s - b.s || a.w - b.w || a.n - b.n)
    .map((x) => x.q);
  const pairs: PracticeQuestion[] = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) pairs.push(...pairQuestions(pool[i]!, pool[j]!));
  const queues: Record<PracticeKind, PracticeQuestion[]> = {
    grade: order(pool.flatMap(gradeQuestions)),
    pair: order(pairs),
    check: order(pool.flatMap(checkQuestions)),
    risk: order(pool.flatMap((r) => riskQuestions(r, rng))),
    engines: order(pool.flatMap(engineQuestions)),
    fit: order(pool.flatMap((r) => fitQuestions(r, rng))),
  };

  const out: PracticeQuestion[] = [];
  const usedSkill = new Set<string>();
  const usedReportSkill = new Set<string>();
  const ok = (x: PracticeQuestion) => !usedReportSkill.has(`${x.see.reportId}:${x.skill}`);
  const add = (kind: PracticeKind, k: number) => {
    const [x] = queues[kind].splice(k, 1);
    out.push(x!);
    usedSkill.add(x!.skill);
    usedReportSkill.add(`${x!.see.reportId}:${x!.skill}`);
  };
  const take = (kind: PracticeKind): boolean => {
    const q = queues[kind];
    // Prefer a skill not asked yet this round, and not the same answer as the last question of this kind.
    const idx = q.findIndex((x) => ok(x) && !usedSkill.has(x.skill) && answerOf(x) !== lastAnswer(out, kind));
    const i = idx >= 0 ? idx : q.findIndex((x) => ok(x) && !usedSkill.has(x.skill));
    const k = i >= 0 ? i : q.findIndex(ok);
    if (k < 0) return false;
    add(kind, k);
    return true;
  };

  // "Practice on today's pick": open with the same questions the Today card promised (see `leadQuestions`).
  if (leadReport) {
    for (const x of leadQuestions(leadReport, { recent, skills, size: Math.min(LEAD_QUESTIONS, size) })) {
      for (const q of Object.values(queues)) { const k = q.findIndex((y) => y.id === x.id); if (k >= 0) q.splice(k, 1); }
      out.push(x);
      usedSkill.add(x.skill);
      usedReportSkill.add(`${x.see.reportId}:${x.skill}`);
    }
  }
  const opening = out.length;

  // "Practice your misses": one question per missed skill first, any kind — a fresh one when there is one.
  for (const skill of focus) {
    if (out.length >= size || usedSkill.has(skill)) continue;
    let best: { kind: PracticeKind; k: number; s: number } | null = null;
    for (const kind of Object.keys(queues) as PracticeKind[]) {
      const k = queues[kind].findIndex((x) => x.skill === skill && ok(x));
      if (k < 0) continue;
      const s = seen.has(queues[kind][k]!.id) ? 1 : 0;
      if (!best || s < best.s) best = { kind, k, s };
    }
    if (best) add(best.kind, best.k);
  }

  // A mix: grade, pair, check, risk, engines, fit — kinds you haven't met lately first (a round has 5 slots for 6
  // kinds, so the one left out comes round next time) — then whatever is left, numbers first.
  const plan = kindsByRecency(['grade', 'pair', 'check', 'risk', 'engines', 'fit'], recent);
  for (const kind of plan) if (out.length < size && !out.some((x) => x.kind === kind)) take(kind);
  for (const kind of ['grade', 'pair', 'engines', 'check', 'risk', 'fit'] as PracticeKind[]) while (out.length < size && take(kind)) { /* fill */ }
  if (focus.length) return out;
  const head = out.slice(0, opening);
  return [...head, ...spreadKinds(out.slice(opening), head[head.length - 1]?.kind)];
}

/** A question's kind from its id ("grade:…", "compound:…" is an engines question). */
function kindOfId(id: string): PracticeKind | undefined {
  const head = id.slice(0, id.indexOf(':'));
  if (head === 'compound' || head === 'engine2') return 'engines';
  return (['grade', 'pair', 'risk', 'check', 'fit'] as const).find((k) => k === head);
}

/** Kinds not asked lately first (never asked → first), keeping the given order among equals. */
export function kindsByRecency(kinds: PracticeKind[], recent: readonly string[]): PracticeKind[] {
  const last = new Map<PracticeKind, number>();
  recent.forEach((id, i) => { const k = kindOfId(id); if (k) last.set(k, i); });
  return kinds.map((k, n) => ({ k, n, at: last.get(k) ?? -1 })).sort((a, b) => a.at - b.at || a.n - b.n).map((x) => x.k);
}

/** Keep two questions of the same kind apart where possible (the plan already alternates; fills may not). */
function spreadKinds(qs: PracticeQuestion[], before?: PracticeKind): PracticeQuestion[] {
  const out: PracticeQuestion[] = [];
  const rest = qs.slice();
  while (rest.length) {
    const prev = out.length ? out[out.length - 1]!.kind : before;
    const i = rest.findIndex((q) => q.kind !== prev);
    out.push(rest.splice(i >= 0 ? i : 0, 1)[0]!);
  }
  return out;
}

const answerOf = (q: PracticeQuestion) => q.options.find((o) => o.correct)?.text;
/** So two questions of a kind don't share the same answer (people would learn "it's always Strong"). */
const lastAnswer = (qs: PracticeQuestion[], kind: PracticeKind) => {
  const g = qs.filter((q) => q.kind === kind);
  return g.length && kind !== 'pair' && kind !== 'risk' ? answerOf(g[g.length - 1]!) : undefined;
};

/** "it’s Strong", "it hurts", "it doesn’t pass", "it’s about ×14" — the right answer inside a sentence. */
/**
 * What you answered, for a missed row on the results ("You said Weak", "You picked NWND"). A risk question's options
 * are long sentences, so a wrong pick there is named for what it was: one of the reasons it could win.
 */
export function yourAnswerLine(q: PracticeQuestion, picked: number | null): string | undefined {
  const o = picked === null ? undefined : q.options[picked];
  if (!o || o.correct) return undefined;
  if (q.kind === 'risk') return 'You picked a reason it could win';
  if (q.kind === 'pair') return `You picked ${o.text}`;
  if (q.kind === 'fit') return q.id.includes(':hold:') ? 'You picked a line that lifts it' : `You picked “${o.text}”`;
  return `You said ${o.text.replace(/^About /, 'about ')}`;
}

/**
 * Keyboard shortcuts in a round: A/B/C (or 1/2/3) picks an answer, Enter moves on once you've answered.
 * Returns what a key does, or null to leave it to the browser (typing, modifiers, links and other buttons).
 */
export function practiceKey(
  e: { key: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  options: number, answered: boolean, onOption: boolean,
): { pick: number } | 'next' | null {
  if (e.altKey || e.ctrlKey || e.metaKey) return null;
  if (e.key === 'Enter') return answered && onOption ? 'next' : null;
  if (answered || e.shiftKey) return null;
  const k = e.key.toLowerCase();
  const n = /^[1-9]$/.test(k) ? Number(k) - 1 : /^[a-i]$/.test(k) ? k.charCodeAt(0) - 97 : -1;
  return n >= 0 && n < options ? { pick: n } : null;
}

export function rightAnswerLine(text: string): string {
  if (text === 'Passes') return 'it passes';
  if (/^Doesn/.test(text)) return 'it doesn’t pass';
  if (/^It /.test(text)) return text.replace(/^It /, 'it ');
  if (/^About /.test(text)) return `it’s ${text.replace(/^About /, 'about ')}`;
  if (/^Barely/.test(text)) return 'it barely changes your return';
  return `it’s ${text}`;
}

/** Fewer than this and a round isn't worth starting. */
export const MIN_ROUND = 3;

/** Score line + a kind word for the end of a round. */
export function roundVerdict(right: number, total: number): { title: string; body: string } {
  if (total > 0 && right === total) return { title: 'All right — sharp reading', body: 'You read these numbers the way the research does. Try a round on the next pick tomorrow.' };
  if (right >= Math.ceil(total * 0.6)) return { title: 'Good reading', body: 'Most of these you already see. Look over the ones you missed — each has its rule of thumb.' };
  return { title: 'That’s what practice is for', body: 'These rules of thumb take a few rounds to stick. Read the ones you missed, then try again.' };
}

// ---------------------------------------------------------------- tiny seeded randomness (tests pass their own)

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const pick = <T,>(xs: T[], rng: () => number): T => xs[Math.floor(rng() * xs.length)]!;

// ---------------------------------------------------------------- progress (this device; `practiceSync` keeps the account in step)

export interface PracticeProgress {
  rounds: number;
  /** The last finished round. */
  last?: { at: number; right: number; total: number };
  /** Ids of recently asked questions, newest last (at most 40). */
  recent: string[];
  /** Per skill: how often asked, how often right first time. */
  skills: Record<string, { seen: number; right: number }>;
  /** The last "today's pick" a round was played on (so Today stops offering it). */
  lastLead?: string;
}

const KEY = 'hb.practice';
const MAX_RECENT = 40;
const listeners = new Set<() => void>();
let cache: PracticeProgress | null = null;

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);

/** Storage is untrusted: keep only well-formed fields. */
export function cleanPractice(raw: unknown): PracticeProgress {
  const out: PracticeProgress = { rounds: 0, recent: [], skills: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;
  out.rounds = num(r.rounds);
  const l = r.last as Record<string, unknown> | undefined;
  if (l && typeof l === 'object' && num(l.at) > 0 && num(l.total) > 0 && num(l.right) <= num(l.total)) {
    out.last = { at: num(l.at), right: num(l.right), total: num(l.total) };
  }
  if (typeof r.lastLead === 'string' && r.lastLead) out.lastLead = r.lastLead;
  if (Array.isArray(r.recent)) out.recent = r.recent.filter((x): x is string => typeof x === 'string').slice(-MAX_RECENT);
  if (r.skills && typeof r.skills === 'object' && !Array.isArray(r.skills)) {
    for (const [k, v] of Object.entries(r.skills as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const seen = num((v as Record<string, unknown>).seen), right = Math.min(seen, num((v as Record<string, unknown>).right));
      if (seen > 0) out.skills[k] = { seen, right };
    }
  }
  return out;
}

export function readPractice(): PracticeProgress {
  if (!cache) cache = cleanPractice(storage.get<unknown>(KEY, null));
  return cache;
}

/** Replace this device's progress (account sync). */
export function writePractice(p: PracticeProgress) {
  cache = p;
  storage.set(KEY, p);
  listeners.forEach((l) => l());
}

/** A finished round: `results` = for each question, right on the first try or not. */
export function recordRound(questions: PracticeQuestion[], results: boolean[], now = Date.now(), lead?: string): PracticeProgress {
  const prev = readPractice();
  const skills = { ...prev.skills };
  questions.forEach((q, i) => {
    const s = skills[q.skill] ?? { seen: 0, right: 0 };
    skills[q.skill] = { seen: s.seen + 1, right: s.right + (results[i] ? 1 : 0) };
  });
  const right = results.filter(Boolean).length;
  const next: PracticeProgress = {
    rounds: prev.rounds + 1,
    last: { at: now, right, total: questions.length },
    recent: [...prev.recent.filter((id) => !questions.some((q) => q.id === id)), ...questions.map((q) => q.id)].slice(-MAX_RECENT),
    skills,
  };
  const lastLead = lead ?? prev.lastLead;
  if (lastLead) next.lastLead = lastLead;
  writePractice(next);
  return next;
}

/**
 * Two copies of practice progress (this device and the account) → one. Nothing played on either is lost:
 * the copy with the newer round leads (its last round, its recent questions last), and each skill keeps the
 * copy that has seen it more often. Same inputs in any order give the same result.
 */
export function mergePractice(a: PracticeProgress, b: PracticeProgress): PracticeProgress {
  const at = (p: PracticeProgress) => p.last?.at ?? 0;
  const [older, newer] = at(a) > at(b) || (at(a) === at(b) && a.rounds > b.rounds) ? [b, a] : [a, b];
  const skills: PracticeProgress['skills'] = {};
  for (const k of new Set([...Object.keys(older.skills), ...Object.keys(newer.skills)])) {
    const x = older.skills[k], y = newer.skills[k];
    const best = !x ? y! : !y ? x : y.seen > x.seen || (y.seen === x.seen && y.right >= x.right) ? y : x;
    skills[k] = { ...best };
  }
  const out: PracticeProgress = {
    rounds: Math.max(older.rounds, newer.rounds),
    recent: [...older.recent.filter((id) => !newer.recent.includes(id)), ...newer.recent].slice(-MAX_RECENT),
    skills,
  };
  const last = newer.last ?? older.last;
  if (last) out.last = { ...last };
  const lead = newer.lastLead ?? older.lastLead;
  if (lead) out.lastLead = lead;
  return out;
}

/** Same progress? (Skill order doesn't matter.) */
export function samePractice(a: PracticeProgress, b: PracticeProgress): boolean {
  const canon = (p: PracticeProgress) => JSON.stringify([
    p.rounds, p.last ? [p.last.at, p.last.right, p.last.total] : null, p.recent, p.lastLead ?? null,
    Object.keys(p.skills).sort().map((k) => [k, p.skills[k]!.seen, p.skills[k]!.right]),
  ]);
  return canon(a) === canon(b);
}

/** Has nothing been played yet? */
export const emptyPractice = (p: PracticeProgress) => p.rounds === 0 && !p.recent.length && !Object.keys(p.skills).length;

// ---------------------------------------------------------------- "Practice on today's pick" (Today)

/** How many practice questions a report can give on its own (a "today's pick" round needs a few). */
export function questionsOn(r: Report): number {
  return gradeQuestions(r).length + checkQuestions(r).length + engineQuestions(r).length + (r.bear.some((b) => b.trim()) ? 1 : 0);
}

/** The fewest questions on today's pick worth offering a round for. */
export const MIN_LEAD = 2;

/**
 * Offer "Practice on today's pick" on Today? For people who've finished the course or played a round already —
 * once per pick: not after a round on it, not after "Not now" on it, and only when the pick gives a few questions.
 */
export function offerTodayPractice(ctx: { reportId: string | undefined; questions: number; courseDone: boolean; progress: PracticeProgress; skipped: string | null }): boolean {
  if (!ctx.reportId || ctx.questions < MIN_LEAD) return false;
  if (!ctx.courseDone && ctx.progress.rounds === 0) return false;
  return ctx.progress.lastLead !== ctx.reportId && ctx.skipped !== ctx.reportId;
}

const SKIP_KEY = 'hb.practice.skip';
const skipListeners = new Set<() => void>();
/** "Not now" on Today hides the offer for this pick only (on this device). */
export function skipTodayPractice(reportId: string) {
  storage.set(SKIP_KEY, reportId);
  skipListeners.forEach((l) => l());
}
export function readSkippedPractice(): string | null {
  const v = storage.get<unknown>(SKIP_KEY, null);
  return typeof v === 'string' ? v : null;
}
export function useSkippedPractice(): string | null {
  return useSyncExternalStore((l) => { skipListeners.add(l); return () => void skipListeners.delete(l); }, readSkippedPractice);
}

/** For tests. */
export function resetPracticeCache() { cache = null; }

export function onPracticeChange(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function usePractice(): PracticeProgress {
  return useSyncExternalStore(onPracticeChange, readPractice);
}
