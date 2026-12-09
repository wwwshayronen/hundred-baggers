import { METRIC_META, type Grade, type Metric, type MetricKey, type Report } from '@hb/shared';
import { gradeMetric } from '@hb/shared/grading';
import { useSyncExternalStore } from 'react';
import { BENCHMARKS } from './benchmark.ts';
import { formatValue, gradeLabel } from './format.ts';
import { storage } from './storage.ts';

/*
 * "Practice with real research": short rounds of questions built from the reports Claude wrote for you.
 * Three kinds — is this number strong (grade), which of two looks better for a 100-bagger (pair),
 * and which line is a reason it could fail (risk). Pure question building + a small progress store.
 */

export type PracticeKind = 'grade' | 'pair' | 'risk';

export interface PracticeOption {
  text: string;
  /** A second line under the option (e.g. the number), optional. */
  sub?: string;
  correct: boolean;
}

/** Where "see it in the research" goes after the round. */
export interface PracticeSee { reportId: string; ticker: string; tab: 'numbers' | 'risks'; focus?: string[] }

export interface PracticeQuestion {
  /** Stable id: same question on the same research → same id (used to avoid repeats). */
  id: string;
  kind: PracticeKind;
  /** What the question trains: a metric key, or "risk". */
  skill: MetricKey | 'risk';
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

/** "<TICKER> …" — the number in a sentence a beginner can read. */
function gradePrompt(key: MetricKey, ticker: string, value: number): string {
  const v = formatValue(value, METRIC_META[key].unit);
  switch (key) {
    case 'revenueGrowth': return `${ticker}’s sales grew ${v} a year.`;
    case 'roic': return `${ticker} earns ${v} a year on the money it puts into the business.`;
    case 'grossMargin': return `${ticker} keeps ${v} of each sale after the direct cost of making it.`;
    case 'netCash': return value >= 0 ? `${ticker} has ${v} more cash than debt.` : `${ticker} owes ${formatValue(-value, 'usd')} more than it holds in cash.`;
    case 'shareCount': return value < 0 ? `${ticker} buys back ${formatValue(-value, 'pct')} of its shares every year.` : `${ticker} adds ${v} more shares every year.`;
    case 'insiderOwnership': return `${ticker}’s founders and bosses own ${v} of the company.`;
    case 'marketCap': return `${ticker} is worth ${v} in total.`;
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
  return metricsOf(r).flatMap((m) => {
    if (!GRADE_KEYS.has(m.key) || m.value === null || !Number.isFinite(m.value)) return [];
    if (gradeMetric(m.key, m.value, ctx) !== m.grade) return []; // the rule wouldn't explain the answer
    const label = METRIC_META[m.key].label;
    return [{
      id: `grade:${r.id}:${m.key}`,
      kind: 'grade' as const,
      skill: m.key,
      eyebrow: `${r.ticker} · ${label}`,
      prompt: `${gradePrompt(m.key, r.ticker, m.value)} For a 100‑bagger, is that…`,
      options: GRADES.map((g) => ({ text: gradeLabel[g], correct: g === m.grade })),
      rule: gradeRule(m.key),
      metric: m,
      detail: m.explain ? firstSentence(m.explain) : undefined,
      recap: `${r.ticker} ${label.toLowerCase()}: ${gradeLabel[m.grade]}`,
      see: { reportId: r.id, ticker: r.ticker, tab: 'numbers', focus: [m.key] },
      term: m.key,
    }];
  });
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
  return [{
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
  }];
}

/**
 * One round: up to `size` questions from these reports, mixing kinds (grade, pair, risk), skipping the ones in
 * `recent` when there are enough others, and not asking about the same number twice in a round.
 */
export function buildRound(reports: Report[], opts: { size?: number; recent?: string[]; rng?: () => number } = {}): PracticeQuestion[] {
  const { size = ROUND_SIZE, recent = [], rng = Math.random } = opts;
  const pool = reports.slice(0, 8);
  const seen = new Set(recent);
  const fresh = (qs: PracticeQuestion[]) => {
    const shuffled = shuffle(qs, rng);
    return [...shuffled.filter((q) => !seen.has(q.id)), ...shuffled.filter((q) => seen.has(q.id))];
  };
  const grade = fresh(pool.flatMap(gradeQuestions));
  const pairs: PracticeQuestion[] = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) pairs.push(...pairQuestions(pool[i]!, pool[j]!));
  const pair = fresh(pairs);
  const risk = fresh(pool.flatMap((r) => riskQuestions(r, rng)));

  // A mix: grade, pair, grade, risk, pair — then whatever is left.
  const plan: PracticeKind[] = ['grade', 'pair', 'grade', 'risk', 'pair'];
  const queues: Record<PracticeKind, PracticeQuestion[]> = { grade, pair, risk };
  const out: PracticeQuestion[] = [];
  const usedSkill = new Set<string>();
  const usedReportSkill = new Set<string>();
  const take = (kind: PracticeKind): boolean => {
    const q = queues[kind];
    // Prefer a skill not asked yet this round; never the same number on the same company twice.
    const ok = (x: PracticeQuestion) => !usedReportSkill.has(`${x.see.reportId}:${x.skill}`);
    const idx = q.findIndex((x) => ok(x) && !usedSkill.has(x.skill) && !(kind === 'grade' && answerOf(x) === lastGradeAnswer(out)));
    const i = idx >= 0 ? idx : q.findIndex((x) => ok(x) && !usedSkill.has(x.skill));
    const k = i >= 0 ? i : q.findIndex(ok);
    if (k < 0) return false;
    const [x] = q.splice(k, 1);
    out.push(x!);
    usedSkill.add(x!.skill);
    usedReportSkill.add(`${x!.see.reportId}:${x!.skill}`);
    return true;
  };
  for (const kind of plan) if (out.length < size) take(kind);
  for (const kind of ['grade', 'pair', 'risk'] as PracticeKind[]) while (out.length < size && take(kind)) { /* fill */ }
  return out;
}

const answerOf = (q: PracticeQuestion) => q.options.find((o) => o.correct)?.text;
/** So two grade questions in a row don't share the same answer (people would learn "it's always Strong"). */
const lastGradeAnswer = (qs: PracticeQuestion[]) => {
  const g = qs.filter((q) => q.kind === 'grade');
  return g.length ? answerOf(g[g.length - 1]!) : undefined;
};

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

// ---------------------------------------------------------------- progress (this device; the account comes later)

export interface PracticeProgress {
  rounds: number;
  /** The last finished round. */
  last?: { at: number; right: number; total: number };
  /** Ids of recently asked questions, newest last (at most 40). */
  recent: string[];
  /** Per skill: how often asked, how often right first time. */
  skills: Record<string, { seen: number; right: number }>;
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

function writePractice(p: PracticeProgress) {
  cache = p;
  storage.set(KEY, p);
  listeners.forEach((l) => l());
}

/** A finished round: `results` = for each question, right on the first try or not. */
export function recordRound(questions: PracticeQuestion[], results: boolean[], now = Date.now()): PracticeProgress {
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
  writePractice(next);
  return next;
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
