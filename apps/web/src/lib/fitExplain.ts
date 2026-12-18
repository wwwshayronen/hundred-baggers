import type { CheckStatus, Grade, Report, SectionId } from '@hb/shared';
import { scoreJourney } from './deepDives.ts';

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
  line: string;
  tone: FitTone;
}

/** Highest first. The research guide says "8+ is rare"; the ring turns green at 7 and amber at 5. */
export const FIT_BANDS: readonly FitBand[] = [
  { min: 8, label: 'A rare fit', tone: 'good', line: 'Few companies Claude researches score this high: most of the 100-bagger profile is there.' },
  { min: 7, label: 'A good fit', tone: 'good', line: 'Much of the 100-bagger profile is there, with a gap or two still to watch.' },
  { min: 5, label: 'A partial fit', tone: 'ok', line: 'Some of the profile is there; other parts are missing or not proven yet.' },
  { min: 0, label: 'A weak fit', tone: 'bad', line: 'Too much of the profile is missing for this method, even if it’s a fine company.' },
];

export function fitBand(score: number): FitBand {
  return FIT_BANDS.find((b) => score >= b.min) ?? FIT_BANDS[FIT_BANDS.length - 1]!;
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

/** One sentence for the ring's button name: "100× fit: 7.8 out of 10, a good fit. What does it mean?" */
export function fitLabel(score: number): string {
  return `100× fit: ${round1(score).toFixed(1)} out of 10, ${fitBand(score).label.toLowerCase()}. What does it mean?`;
}

/** Where a score sits on the 0–10 scale, as a percentage (clamped). */
export const fitPct = (score: number) => Math.max(0, Math.min(100, score * 10));
