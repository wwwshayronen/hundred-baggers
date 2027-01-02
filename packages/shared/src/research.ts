/**
 * The daily research file format.
 *
 * Claude writes a *draft* (research/drafts/YYYY-MM-DD.json), then
 * `node tools/build-research.ts YYYY-MM-DD` validates it and writes the
 * final drop (research/YYYY-MM-DD.json) that the server loads into Firestore.
 * Dependency-free so it runs with plain `node` (type stripping).
 */
import { gradeMetric } from './grading.ts';
import { MAX_TIP_ANSWERS, TIP_VERDICTS, tipKey, type TipVerdict } from './tips.ts';
import {
  isDigAngle, MAX_GOAL_QUESTIONS, METRIC_META, SECTION_TITLES,
  type ChecklistItem, type DigAngle, type Grade, type Metric, type MetricKey, type Report, type SectionId, type SeriesPoint,
} from './index.ts';

export interface DraftMetric {
  key: MetricKey;
  value: number | null;
  explain: string;
  series?: SeriesPoint[];
}

export interface PickDraft {
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  why: string;
  /** 1–2 plain sentences: what they make or do, who pays them, for what. No jargon. */
  whatTheyDo: string;
  oneLiner: string;
  story: string;
  fitScore: number;
  checklist: ChecklistItem[];
  sections: { id: SectionId; verdict: string; grade: Grade }[];
  metrics: DraftMetric[];
  twinEngines: Report['twinEngines'];
  priceHistory?: SeriesPoint[];
  bull: string[];
  bear: string[];
  mustGoRight: string[];
  killSwitches: string[];
  sources: { title: string; url: string }[];
}

export interface DeepDiveDraft {
  reportId: string;
  /** The question this dive answers — one of DIG_ANGLES (the `questions` keys in the queue). Older drops lack it. */
  angle?: DigAngle;
  title: string;
  /** The straight answer to that question in 1–2 plain sentences, shown before the full chapter. Older drops lack it. */
  answer?: string;
  /** Answering "is <must-go-right item n> still on track?" (`goal:<n>` in the queue): n, 0-based. Use with angle `news`. */
  goal?: number;
  body: string;
  findings: string[];
  scoreChange: number;
  newBull?: string[];
  newBear?: string[];
  sources?: { title: string; url: string }[];
}

/**
 * The answer to a tip people asked Claude to research ("Heard about a stock?"; the queue's `tips[]`).
 * One entry can answer several spellings of the same company (`keys`).
 */
export interface TipAnswerDraft {
  /** The queue's tip keys this answers, e.g. ["acme", "acme-corp"]. */
  keys: string[];
  verdict: TipVerdict;
  ticker?: string;
  name?: string;
  /** 1–2 plain sentences, first thing the person reads (30–280 characters). */
  answer: string;
  /** `researched`: an earlier report's id, or `<date>-<TICKER>` of a pick in this draft. */
  reportId?: string;
  /** `not-a-fit`: 2–4 plain reasons, most important first. */
  reasons?: string[];
  /** `not-a-fit`: at least 2 sources you opened. */
  sources?: { title: string; url: string }[];
}

/** One researched company and the user groups (from /api/public/queue) it is for. */
export interface PickEntry<P> {
  /** Filter groups that get it as their pick. Empty only for a pick made to answer a tip (`tipAnswers`). */
  groups: string[];
  pick: P;
}

export interface ResearchDraft {
  date: string;
  picks: PickEntry<PickDraft>[];
  deepDives: DeepDiveDraft[];
  tipAnswers?: TipAnswerDraft[];
}

/** The built file. Each pick is a complete Report; deep dives are appended and tip answers sent out at ingest. */
export interface ResearchDrop {
  date: string;
  picks: PickEntry<Report>[];
  deepDives: DeepDiveDraft[];
  tipAnswers?: TipAnswerDraft[];
}

const SECTION_IDS: SectionId[] = ['growth', 'profitability', 'safety', 'price', 'owners'];
const CHECK_KEYS = ['smallCap', 'highRoic', 'runway', 'ownerOperator', 'valuation', 'moat', 'coffeeCan'];
const METRIC_KEYS = Object.keys(METRIC_META) as MetricKey[];

/** Returns a list of problems; empty means valid. */
export function validateDraft(d: ResearchDraft): string[] {
  const e: string[] = [];
  const str = (v: unknown, path: string, min = 1) => {
    if (typeof v !== 'string' || v.trim().length < min) e.push(`${path} must be a string (min ${min} chars)`);
  };
  const arr = (v: unknown, path: string, min = 1) => {
    if (!Array.isArray(v) || v.length < min) e.push(`${path} must be an array with at least ${min} item(s)`);
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) e.push('date must be YYYY-MM-DD');
  arr(d.picks, 'picks', 0);
  arr(d.deepDives, 'deepDives', 0);
  if (d.tipAnswers !== undefined) arr(d.tipAnswers, 'tipAnswers', 0);
  if (!d.picks?.length && !d.deepDives?.length && !d.tipAnswers?.length) e.push('a draft needs at least one pick, deep dive or tip answer');
  // A pick may serve no group when it was made to answer a tip.
  const tipReports = new Set((d.tipAnswers ?? []).filter((t) => t?.verdict === 'researched').map((t) => t.reportId));
  const seenGroups = new Set<string>();
  const seenTickers = new Set<string>();
  d.picks?.forEach((entry, i) => {
    const forTip = typeof entry.pick?.ticker === 'string' && tipReports.has(reportIdFor(d.date, entry.pick.ticker));
    if (!Array.isArray(entry.groups) || (entry.groups.length === 0 && !forTip)) e.push(`picks[${i}].groups must list at least one group id (or answer a tip: a tipAnswers entry with verdict "researched" and its reportId)`);
    for (const g of entry.groups ?? []) {
      if (seenGroups.has(g)) e.push(`group ${g} has more than one pick`);
      seenGroups.add(g);
    }
    const t = entry.pick?.ticker?.toUpperCase();
    if (t && seenTickers.has(t)) e.push(`ticker ${t} appears in two picks — merge their groups instead`);
    if (t) seenTickers.add(t);
    validatePick(entry.pick, `picks[${i}].pick`, e);
  });
  d.deepDives?.forEach((x, i) => {
    str(x.reportId, `deepDives[${i}].reportId`);
    if (!isDigAngle(x.angle)) e.push(`deepDives[${i}].angle must be one of management, moat, bear, customers, valuation, news`);
    str(x.title, `deepDives[${i}].title`);
    e.push(...answerProblems(x.answer, `deepDives[${i}].answer`));
    if (x.goal !== undefined) {
      if (!Number.isInteger(x.goal) || x.goal < 0 || x.goal >= MAX_GOAL_QUESTIONS) e.push(`deepDives[${i}].goal must be 0..${MAX_GOAL_QUESTIONS - 1} — the n of "goal:<n>" in the queue`);
      else if (x.angle !== 'news') e.push(`deepDives[${i}].goal needs angle "news" — an on-track check reads the latest results`);
    }
    str(x.body, `deepDives[${i}].body`, 400);
    if (typeof x.scoreChange !== 'number' || Math.abs(x.scoreChange) > 3) e.push(`deepDives[${i}].scoreChange must be -3..3`);
  });
  e.push(...tipAnswerProblems(d.tipAnswers ?? []));
  return e;
}

/** Problems with the draft's tip answers (whether a `researched` reportId exists is checked by build-research). */
export function tipAnswerProblems(answers: readonly TipAnswerDraft[]): string[] {
  const e: string[] = [];
  if (answers.length > MAX_TIP_ANSWERS) e.push(`tipAnswers: at most ${MAX_TIP_ANSWERS} per day — answer the most-asked first`);
  const seen = new Set<string>();
  answers.forEach((t, i) => {
    const at = `tipAnswers[${i}]`;
    if (!t || typeof t !== 'object') return void e.push(`${at} is missing`);
    if (!Array.isArray(t.keys) || t.keys.length === 0) e.push(`${at}.keys must list the queue's tip key(s) it answers`);
    for (const k of t.keys ?? []) {
      if (typeof k !== 'string' || !k || tipKey(k) !== k) e.push(`${at}.keys: "${k}" is not a tip key — copy it from the queue's tips[].key`);
      else if (seen.has(k)) e.push(`tip key "${k}" is answered twice`);
      seen.add(k);
    }
    if (!(TIP_VERDICTS as readonly string[]).includes(t.verdict)) e.push(`${at}.verdict must be one of ${TIP_VERDICTS.join(', ')}`);
    e.push(...answerProblems(t.answer, `${at}.answer`));
    const named = (k: 'ticker' | 'name') => {
      if (typeof t[k] !== 'string' || !t[k]!.trim()) e.push(`${at}.${k} is needed for a "${t.verdict}" answer`);
    };
    if (t.verdict === 'researched') {
      named('ticker'); named('name');
      if (typeof t.reportId !== 'string' || !t.reportId) e.push(`${at}.reportId is needed: the report that answers it (an earlier one, or a pick in this draft)`);
      else if (typeof t.ticker === 'string' && !t.reportId.endsWith(`-${t.ticker.toUpperCase().replace(/[^A-Z0-9.]/g, '')}`)) e.push(`${at}.reportId ${t.reportId} is not a report on ${t.ticker}`);
    }
    if (t.verdict === 'not-a-fit') {
      named('ticker'); named('name');
      if (!Array.isArray(t.reasons) || t.reasons.length < 2 || t.reasons.length > 4) e.push(`${at}.reasons must list 2–4 plain reasons`);
      else t.reasons.forEach((r, j) => { if (typeof r !== 'string' || r.trim().length < 15 || r.length > 200) e.push(`${at}.reasons[${j}] must be one plain sentence (15–200 characters)`); });
      if (!Array.isArray(t.sources) || t.sources.length < 2) e.push(`${at}.sources must list at least 2 sources you opened`);
    }
    if (t.verdict !== 'researched' && t.reportId !== undefined) e.push(`${at}.reportId only goes with verdict "researched"`);
    t.sources?.forEach((s, j) => { if (!/^https?:\/\//.test(s?.url ?? '')) e.push(`${at}.sources[${j}].url must be http(s)`); });
  });
  return e;
}

/** A short answer is 1–2 plain sentences: long enough to say something, short enough to read in one breath. */
export function answerProblems(v: unknown, at: string): string[] {
  if (typeof v !== 'string' || v.trim().length < 30) return [`${at} must be a string (min 30 chars): the straight answer to the question`];
  const t = v.trim();
  if (t.length > 280) return [`${at} must be under 280 characters — 1–2 sentences; the detail goes in body`];
  const sentences = t.split(/(?<=[a-z0-9)%”’][.!?])\s+(?=[A-Z0-9"“‘(])/).length;
  if (sentences > 2) return [`${at} must be 1–2 sentences (found ${sentences})`];
  return [];
}

function validatePick(p: PickDraft | undefined, at: string, e: string[]) {
  const str = (v: unknown, path: string, min = 1) => {
    if (typeof v !== 'string' || v.trim().length < min) e.push(`${path} must be a string (min ${min} chars)`);
  };
  const arr = (v: unknown, path: string, min = 1) => {
    if (!Array.isArray(v) || v.length < min) e.push(`${path} must be an array with at least ${min} item(s)`);
  };
  if (!p) return void e.push(`${at} is missing`);
  {
    for (const k of ['ticker', 'name', 'why', 'oneLiner', 'sector'] as const) str(p[k], `${at}.${k}`);
    str(p.story, `${at}.story`, 400);
    str(p.whatTheyDo, `${at}.whatTheyDo`, 30);
    if (typeof p.whatTheyDo === 'string' && p.whatTheyDo.length > 260) e.push(`${at}.whatTheyDo must be under 260 characters`);
    if (typeof p.fitScore !== 'number' || p.fitScore < 0 || p.fitScore > 10) e.push(`${at}.fitScore must be 0–10`);
    for (const k of CHECK_KEYS) {
      const c = p.checklist?.find((x) => x.key === k);
      if (!c) e.push(`${at}.checklist missing "${k}"`);
      else if (!['pass', 'fail', 'unclear'].includes(c.status)) e.push(`${at}.checklist.${k}.status invalid`);
    }
    for (const id of SECTION_IDS) if (!p.sections?.some((s) => s.id === id)) e.push(`${at}.sections missing "${id}"`);
    for (const k of METRIC_KEYS) {
      const m = p.metrics?.find((x) => x.key === k);
      if (!m) { e.push(`${at}.metrics missing "${k}"`); continue; }
      if (m.value !== null && typeof m.value !== 'number') e.push(`${at}.metrics.${k}.value must be number|null`);
      str(m.explain, `${at}.metrics.${k}.explain`, 20);
      if (m.series && !m.series.every((s) => typeof s.label === 'string' && typeof s.value === 'number')) e.push(`${at}.metrics.${k}.series malformed`);
    }
    for (const k of ['bull', 'bear', 'mustGoRight', 'killSwitches'] as const) arr(p[k], `${at}.${k}`, 2);
    arr(p.sources, `${at}.sources`, 3);
    p.sources?.forEach((s, i) => { if (!/^https?:\/\//.test(s.url ?? '')) e.push(`${at}.sources[${i}].url must be http(s)`); });
    str(p.twinEngines?.explain, `${at}.twinEngines.explain`, 40);
  }
}

export const reportIdFor = (date: string, ticker: string) => `${date}-${ticker.toUpperCase().replace(/[^A-Z0-9.]/g, '')}`;

/** Draft → complete Report (grades + sections computed here, never by hand). */
export function buildPick(date: string, p: PickDraft): Report {
  const fcf = p.metrics.find((m) => m.key === 'freeCashFlow');
  const metrics: Metric[] = METRIC_KEYS.map((key) => {
    const m = p.metrics.find((x) => x.key === key)!;
    return {
      key,
      label: METRIC_META[key].label,
      unit: METRIC_META[key].unit,
      value: m.value,
      grade: gradeMetric(key, m.value, { freeCashFlow: fcf }),
      explain: m.explain,
      ...(m.series && m.series.length > 1 ? { series: m.series } : {}),
      source: 'web-research',
    };
  });
  return {
    id: reportIdFor(date, p.ticker),
    createdAt: `${date}T06:00:00.000Z`,
    ticker: p.ticker.toUpperCase(),
    name: p.name,
    exchange: p.exchange,
    sector: p.sector,
    whatTheyDo: p.whatTheyDo,
    oneLiner: p.oneLiner,
    story: p.story,
    fitScore: Math.round(p.fitScore * 10) / 10,
    checklist: CHECK_KEYS.map((k) => p.checklist.find((c) => c.key === k)!),
    sections: SECTION_IDS.map((id) => {
      const s = p.sections.find((x) => x.id === id)!;
      return { id, title: SECTION_TITLES[id], verdict: s.verdict, grade: s.grade, metrics: metrics.filter((m) => METRIC_META[m.key].section === id) };
    }),
    twinEngines: p.twinEngines,
    priceHistory: p.priceHistory ?? [],
    bull: p.bull,
    bear: p.bear,
    mustGoRight: p.mustGoRight,
    killSwitches: p.killSwitches,
    sources: p.sources,
    chapters: [{ day: 1, date, title: 'Why Claude picked it', body: p.why, findings: [], scoreChange: 0 }],
    status: 'new',
  };
}
