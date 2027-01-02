import type { CheckStatus, Grade, Report, SectionId } from '@hb/shared';
import { scoreJourney } from './deepDives.ts';
import { STALE_AFTER_DAYS, ageLabel, daysBetween, longDate } from './freshness.ts';

/**
 * "What does 7.8 mean?" — the 100× fit score in plain words: which band it's in, what in the research lifts it
 * and holds it back (each pointing at the spot in the report), where it sits among the other companies Claude
 * researched, and how deep dives moved it. Pure logic — `FitSheet` renders it.
 *
 * Honest about what the score is: Claude's overall judgement written with the research, not a sum of the parts
 * below. The parts are what the judgement rests on, so a beginner can check it rather than trust it.
 */

export type FitTone = 'good' | 'ok' | 'bad';

export interface FitBand {
  /** Lowest score in the band. */
  min: number;
  label: string;
  /** Two words for tight rows (History, the watchlist): "Rare fit". */
  short: string;
  line: string;
  tone: FitTone;
}

/** Highest first. The research guide says "8+ is rare"; the ring turns green at 7 and amber at 5. */
export const FIT_BANDS: readonly FitBand[] = [
  { min: 8, label: 'A rare fit', short: 'Rare fit', tone: 'good', line: 'Few companies Claude researches score this high: most of the 100-bagger profile is there.' },
  { min: 7, label: 'A good fit', short: 'Good fit', tone: 'good', line: 'Much of the 100-bagger profile is there, with a gap or two still to watch.' },
  { min: 5, label: 'A partial fit', short: 'Partial fit', tone: 'ok', line: 'Some of the profile is there; other parts are missing or not proven yet.' },
  { min: 0, label: 'A weak fit', short: 'Weak fit', tone: 'bad', line: 'Too much of the profile is missing for this method, even if it’s a fine company.' },
];

export function fitBand(score: number): FitBand {
  // Judged at one decimal, like every screen shows it: a 6.96 reads "7.0", so it's a good fit.
  const s = Math.round(score * 10) / 10;
  return FIT_BANDS.find((b) => s >= b.min) ?? FIT_BANDS[FIT_BANDS.length - 1]!;
}

export type DriverKind = 'check' | 'section';

export interface FitDriver {
  kind: DriverKind;
  /** Checklist key or section id — stable for React keys and tests. */
  key: string;
  /** "Earns a lot on its money" / "Is the price fair?" */
  label: string;
  /** The research's own words for this company (the checklist note or the section verdict). */
  detail: string;
  /** Short status word: Passes · Strong · Fails · Weak · Not proven yet · So-so. */
  status: string;
  tone: FitTone;
  /** Where it lives in the report: tab + spotlight id. */
  tab: 'story' | 'numbers';
  focus: string;
}

export interface FitDrivers {
  lifts: FitDriver[];
  holds: FitDriver[];
}

/** A section and the checklist line about the same thing — on the same side, shown once, as the checklist line. */
const SAME_AS: Partial<Record<SectionId, string>> = {
  growth: 'runway',
  profitability: 'highRoic',
  price: 'valuation',
  owners: 'ownerOperator',
};

const CHECK_STATUS: Record<CheckStatus, { status: string; tone: FitTone }> = {
  pass: { status: 'Passes', tone: 'good' },
  fail: { status: 'Fails', tone: 'bad' },
  unclear: { status: 'Not proven yet', tone: 'ok' },
};
const SECTION_STATUS: Record<Grade, { status: string; tone: FitTone }> = {
  good: { status: 'Strong', tone: 'good' },
  bad: { status: 'Weak', tone: 'bad' },
  ok: { status: 'So-so', tone: 'ok' },
};

/**
 * What lifts the score and what holds it back, most serious first.
 * Lifts: checklist passes, then strong sections. Holds: fails and weak sections, then lines not proven yet,
 * then so-so sections. A section is left out when its checklist twin is on the same side (both lift or both hold).
 */
export function fitDrivers(report: Pick<Report, 'checklist' | 'sections'>): FitDrivers {
  const checks = report.checklist.map((c): FitDriver => ({
    kind: 'check', key: c.key, label: c.label, detail: c.note, ...CHECK_STATUS[c.status],
    tab: 'story', focus: `check-${c.key}`,
  }));
  const byKey = new Map(report.checklist.map((c) => [c.key, c]));
  const sections = report.sections
    .filter((s) => {
      const twin = SAME_AS[s.id] ? byKey.get(SAME_AS[s.id]!) : undefined;
      // Same side (both lift, or both hold it back) → the checklist line alone says it.
      return !twin || (CHECK_STATUS[twin.status].tone === 'good') !== (SECTION_STATUS[s.grade].tone === 'good');
    })
    .map((s): FitDriver => ({
      kind: 'section', key: s.id, label: s.title, detail: s.verdict, ...SECTION_STATUS[s.grade],
      tab: 'numbers', focus: `section-${s.id}`,
    }));

  const rank = (d: FitDriver) => (d.tone === 'bad' ? 0 : d.tone === 'ok' ? 1 : 2) * 2 + (d.kind === 'check' ? 0 : 1);
  const all = [...checks, ...sections].sort((a, b) => rank(a) - rank(b));
  return {
    lifts: all.filter((d) => d.tone === 'good'),
    holds: all.filter((d) => d.tone !== 'good'),
  };
}

export interface FitRank {
  /** Other companies Claude researched (this one left out). */
  others: number;
  higher: number;
  same: number;
  /** Other companies' scores, for the dots on the scale. */
  scores: number[];
  line: string;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * "Higher than 11 of the 16 other companies Claude has researched." Compared at one decimal, like the ring shows.
 * Null with fewer than 3 others — a rank among two says nothing.
 */
export function fitRank(report: Pick<Report, 'id' | 'fitScore'>, all: readonly Pick<Report, 'id' | 'fitScore'>[]): FitRank | null {
  const me = round1(report.fitScore);
  const scores = all.filter((r) => r.id !== report.id && Number.isFinite(r.fitScore)).map((r) => round1(r.fitScore));
  if (scores.length < 3) return null;
  const higher = scores.filter((s) => s < me).length;
  const same = scores.filter((s) => s === me).length;
  const n = scores.length;
  let line: string;
  if (higher === n) line = `The highest of the ${n + 1} companies Claude has researched.`;
  else if (higher === 0 && same === 0) line = `The lowest of the ${n + 1} companies Claude has researched.`;
  else line = `Higher than ${higher} of the ${n} other companies Claude has researched${same ? ` (${same} more score the same)` : ''}.`;
  return { others: n, higher, same, scores, line };
}

export interface FitMove {
  start: number;
  now: number;
  dives: number;
  /** "Started at 7.2 on Dec 2. After 2 deep dives it's 7.8." — null when no dive moved it. */
  line: string;
}

/** How deep dives moved the score since Claude's first look. Null when there were none or they changed nothing. */
export function fitMove(report: Pick<Report, 'fitScore' | 'chapters'>, now = new Date()): FitMove | null {
  const steps = scoreJourney(report);
  const dives = steps.length - 1;
  if (dives < 1) return null;
  const first = steps[0]!;
  const start = round1(first.scoreAfter);
  const current = round1(report.fitScore);
  const date = new Date(first.date);
  const sameYear = date.getFullYear() === now.getFullYear();
  const when = Number.isNaN(date.getTime())
    ? ''
    : ` on ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })}`;
  const after = `After ${dives} deep dive${dives === 1 ? '' : 's'}`;
  const line = start === current
    ? `Started at ${start.toFixed(1)}${when}. ${after} it’s the same.`
    : `Started at ${start.toFixed(1)}${when}. ${after} it’s ${current.toFixed(1)}.`;
  return { start, now: current, dives, line };
}

export interface FitAsOf {
  /** "Score from Claude's research on Dec 19, 2026 · yesterday" or "Last updated by a deep dive on … · 3 days ago". */
  line: string;
  /** Nobody has looked in a while: the score may be out of date. */
  stale: boolean;
}

/** How fresh the score is: the newest look at the company (first research or latest deep dive). */
export function fitAsOf(report: Pick<Report, 'createdAt' | 'chapters'>, now = new Date()): FitAsOf {
  const dives = report.chapters.filter((c) => c.day > 1 && c.date).map((c) => c.date).sort();
  const lastDive = dives[dives.length - 1];
  const at = lastDive ?? report.createdAt;
  const days = daysBetween(at, now);
  const lead = lastDive ? 'Last updated by a deep dive on' : 'Score from Claude’s research on';
  return { line: `${lead} ${longDate(at)} · ${ageLabel(days)}`, stale: days > STALE_AFTER_DAYS };
}

/** One sentence for the ring's button name: "100× fit: 7.8 out of 10, a good fit. What does it mean?" */
export function fitLabel(score: number): string {
  return `100× fit: ${round1(score).toFixed(1)} out of 10, ${fitBand(score).label.toLowerCase()}. What does it mean?`;
}

/** Where a score sits on the 0–10 scale, as a percentage (clamped). */
export const fitPct = (score: number) => Math.max(0, Math.min(100, score * 10));

// ── Compare: why one fits better ───────────────────────────────────────────────────────────────────────────────

export type FitSide = 'a' | 'b';

export interface FitDiffRow {
  kind: DriverKind;
  key: string;
  label: string;
  a: { status: string; tone: FitTone };
  b: { status: string; tone: FitTone };
  /** The side the research reads better on for this line. */
  favours: FitSide;
  /** Strong on one side and weak on the other (not just one step apart). */
  wide: boolean;
}

export interface FitDiff {
  /** Higher score, compared at one decimal like the numbers show. Null when they score the same. */
  leader: FitSide | null;
  /** How far apart, one decimal. */
  gap: number;
  rows: FitDiffRow[];
  /** How many lines read better for each side. */
  count: Record<FitSide, number>;
  /** "TIDE scores 1.8 higher." / "Both score 7.1." */
  headline: string;
  /** What the rows add up to, honestly — including when they lean the other way. */
  line: string;
}

const TONE_RANK: Record<FitTone, number> = { bad: 0, ok: 1, good: 2 };

type DiffInput = Pick<Report, 'ticker' | 'fitScore' | 'checklist' | 'sections'>;

/**
 * Where two companies' research reads differently — the checklist lines and section grades that aren't the same —
 * widest gaps first, then the lines that favour the higher score. A section is left out when its checklist twin
 * already says the same thing for the same side.
 */
export function fitDiff(A: DiffInput, B: DiffInput): FitDiff {
  const sa = round1(A.fitScore);
  const sb = round1(B.fitScore);
  const leader: FitSide | null = sa > sb ? 'a' : sb > sa ? 'b' : null;
  const gap = round1(Math.abs(sa - sb));

  const rows: FitDiffRow[] = [];
  const row = (kind: DriverKind, key: string, label: string, a: FitDiffRow['a'], b: FitDiffRow['b']) => {
    const d = TONE_RANK[a.tone] - TONE_RANK[b.tone];
    if (d === 0) return;
    rows.push({ kind, key, label, a, b, favours: d > 0 ? 'a' : 'b', wide: Math.abs(d) === 2 });
  };
  const bChecks = new Map(B.checklist.map((c) => [c.key, c]));
  for (const c of A.checklist) {
    const o = bChecks.get(c.key);
    if (o) row('check', c.key, c.label, CHECK_STATUS[c.status], CHECK_STATUS[o.status]);
  }
  const bSections = new Map(B.sections.map((x) => [x.id, x]));
  for (const x of A.sections) {
    const o = bSections.get(x.id);
    if (!o) continue;
    const a = SECTION_STATUS[x.grade];
    const b = SECTION_STATUS[o.grade];
    const d = TONE_RANK[a.tone] - TONE_RANK[b.tone];
    const twin = SAME_AS[x.id] ? rows.find((r) => r.kind === 'check' && r.key === SAME_AS[x.id]) : undefined;
    if (d !== 0 && twin && twin.favours === (d > 0 ? 'a' : 'b')) continue;
    row('section', x.id, x.title, a, b);
  }

  const order = (r: FitDiffRow) => (r.wide ? 0 : 4) + (leader && r.favours !== leader ? 2 : 0) + (r.kind === 'check' ? 0 : 1);
  rows.sort((x, y) => order(x) - order(y));
  const count = { a: rows.filter((r) => r.favours === 'a').length, b: rows.filter((r) => r.favours === 'b').length };

  const name: Record<FitSide, string> = { a: A.ticker, b: B.ticker };
  const headline = leader ? `${name[leader]} scores ${gap.toFixed(1)} higher.` : `Both score ${sa.toFixed(1)}.`;
  let line: string;
  if (!rows.length) {
    line = 'Their checklists and section grades read the same, so the difference is in Claude’s overall call — read each story and its risks.';
  } else if (!leader) {
    line = `They differ on ${rows.length} line${rows.length === 1 ? '' : 's'}, but Claude weighs them out to the same score.`;
  } else {
    const other: FitSide = leader === 'a' ? 'b' : 'a';
    const lines = (n: number) => `${n} line${n === 1 ? '' : 's'}`;
    line = count[leader] >= count[other]
      ? `${lines(count[leader])} read better for ${name[leader]}${count[other] ? `, ${count[other]} for ${name[other]}` : ''}.`
      : `${lines(count[other])} read better for ${name[other]} and ${count[leader]} for ${name[leader]} — Claude weighs some lines more than others.`;
  }
  return { leader, gap, rows, count, headline, line };
}

// ── My 10: the average ─────────────────────────────────────────────────────────────────────────────────────────

export interface FitAverage {
  avg: number;
  band: FitBand;
  /** Holdings with a score. */
  count: number;
  /** "3 of your 7 are a good fit or better." */
  line: string;
}

/** The average 100× fit of your holdings (those with a score). Null when none has one. */
export function fitAverage(scores: readonly (number | null)[]): FitAverage | null {
  const known = scores.filter((x): x is number => x !== null && Number.isFinite(x));
  if (!known.length) return null;
  const avg = round1(known.reduce((a, b) => a + b, 0) / known.length);
  const good = known.filter((x) => round1(x) >= 7).length;
  const line = known.length === 1
    ? (good ? 'Your one stock is a good fit or better.' : 'Your one stock is below a good fit.')
    : `${good} of your ${known.length} ${good === 1 ? 'is' : 'are'} a good fit or better.`;
  return { avg, band: fitBand(avg), count: known.length, line };
}

/** How many companies sit in each band, highest band first — for "what the bands mean" with real counts. */
export function fitBandCounts(scores: readonly number[]): { band: FitBand; n: number }[] {
  return FIT_BANDS.map((band) => ({ band, n: scores.filter((x) => fitBand(round1(x)) === band).length }));
}

// ── What would change it ───────────────────────────────────────────────────────────────────────────────────────

export interface FitChange {
  key: string;
  /** The research's own words (a "must go right" or "sell signal" line), or a checklist line still to prove. */
  text: string;
  /** A second line for a checklist line still to prove: the research's note. The lists' rows need none. */
  from?: string;
  tab: 'story' | 'risks';
  focus: string;
}

export interface FitChanges {
  up: FitChange[];
  down: FitChange[];
}

/** How many unproven checklist lines "could go up if" lists before the research's own list. */
const UNPROVEN_MAX = 2;

/**
 * What would move the score, from the research itself — never a forecast. Up: checklist lines that are still
 * not proven (proof would lift it; not the price line, which turns on the price), then the "must go right" list. Down: the research's sell signals (the
 * "rethink if" list). Empty lines are dropped; nothing is invented when the research has no list.
 */
/** Where a side's lines come from, said once under its heading. */
export function changeSource(items: readonly FitChange[], dir: 'up' | 'down'): string {
  if (dir === 'down') return 'From the research’s sell signals';
  const checks = items.some((c) => c.tab === 'story');
  const must = items.some((c) => c.tab === 'risks');
  return checks && must ? 'From the checklist and the research’s “What must go right”'
    : checks ? 'From the checklist' : 'From the research’s “What must go right”';
}

export function fitChanges(report: Pick<Report, 'checklist' | 'mustGoRight' | 'killSwitches'>): FitChanges {
  // Keep each line's own index: the Risks tab marks its lines by position (must-2 is the third line, blank or not).
  const lines = (xs: readonly string[] | undefined) => (xs ?? []).map((t, i) => ({ t: t.trim(), i })).filter((x) => x.t);
  // "Reasonable price" turns on the price, not on proof — it isn't something a deep dive can settle.
  const unproven = report.checklist.filter((c) => c.status === 'unclear' && c.key !== 'valuation').slice(0, UNPROVEN_MAX).map((c): FitChange => ({
    key: `check-${c.key}`,
    text: `Claude finds proof for “${c.label}”`,
    from: c.note.trim() ? `Not proven yet. The checklist says: “${c.note.trim()}”` : 'Not proven yet in the checklist',
    tab: 'story', focus: `check-${c.key}`,
  }));
  const must = lines(report.mustGoRight).map(({ t, i }): FitChange => ({
    key: `must-${i}`, text: t, tab: 'risks', focus: `must-${i}`,
  }));
  const down = lines(report.killSwitches).map(({ t, i }): FitChange => ({
    key: `kill-${i}`, text: t, tab: 'risks', focus: `kill-${i}`,
  }));
  return { up: [...unproven, ...must], down };
}
