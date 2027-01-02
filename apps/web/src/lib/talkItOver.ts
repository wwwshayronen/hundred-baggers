import type { Report } from '@hb/shared';
import { fitBand } from './fitExplain.ts';

/**
 * "Talk it over" — a balanced, plain-words take on a pick that a beginner can send to someone they trust
 * (a partner, a parent, a friend who invests) before putting money in. Rules:
 *  - never more reasons it could win than reasons it could go wrong (same count, up to 3);
 *  - always names what would make Claude rethink, the date of the research and that it isn't advice;
 *  - the sender's own line is theirs, quoted, and optional; the question to the other person is optional.
 */

export type TakeQuestion = 'worry' | 'adds-up' | 'know-it';

export const TAKE_QUESTIONS: readonly { id: TakeQuestion; label: string; text: string }[] = [
  { id: 'worry', label: 'What would worry you?', text: 'What would worry you about this one?' },
  { id: 'adds-up', label: 'Does it add up?', text: 'Does anything here sound too good to be true, or not add up?' },
  { id: 'know-it', label: 'Know the business?', text: 'Do you know this company or the kind of business it’s in?' },
];

export interface TakeOptions {
  /** The sender's own words ("why I'm looking at it"). Trimmed; empty = left out. */
  note?: string;
  question?: TakeQuestion | null;
  now?: Date;
}

export interface Take {
  title: string;
  fit: { score: string; band: string };
  /** Why it could win — never longer than `risks`. */
  reasons: string[];
  risks: string[];
  rethink: string | null;
  note: string | null;
  question: string | null;
  /** "Researched by Claude on Dec 22, 2026 · deep dives up to Dec 20". */
  asOf: string;
  footer: string;
  /** The whole take as plain text, ready for a message. */
  text: string;
}

export const TAKE_MAX_POINTS = 3;
export const TAKE_NOTE_MAX = 280;
export const TAKE_FOOTER = 'Research to think with, not advice. Small companies can lose most of their value.';

const clean = (s: string) => s.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Equal counts of upside and downside. With no listed risks the "sell if" signals stand in, then the must-go-rights. */
export function balancedPoints(r: Pick<Report, 'bull' | 'bear' | 'killSwitches' | 'mustGoRight'>, max = TAKE_MAX_POINTS) {
  const bull = r.bull.map(clean).filter(Boolean);
  let bear = r.bear.map(clean).filter(Boolean);
  if (!bear.length) bear = r.killSwitches.map(clean).filter(Boolean);
  if (!bear.length) bear = r.mustGoRight.map((m) => `It needs this to go right: ${clean(m)}`).filter(Boolean);
  const n = Math.min(max, bull.length, bear.length);
  // No downside at all → no upside either: the take says so rather than reading as a pitch.
  return { reasons: bull.slice(0, n), risks: bear.slice(0, n) };
}

export function buildTake(r: Report, opts: TakeOptions = {}): Take {
  const { reasons, risks } = balancedPoints(r);
  const band = fitBand(r.fitScore);
  const score = (Math.round(r.fitScore * 10) / 10).toFixed(1);
  const kill = r.killSwitches.map(clean).find(Boolean) ?? null;
  // Don't say the same thing twice when a "sell if" line already stood in as a risk.
  const rethink = kill && !risks.includes(kill) ? kill : null;
  const note = opts.note ? clean(opts.note).slice(0, TAKE_NOTE_MAX) || null : null;
  const question = TAKE_QUESTIONS.find((q) => q.id === opts.question)?.text ?? null;
  const dives = r.chapters.slice(1).map((c) => c.date).filter(Boolean).sort();
  const lastDive = dives[dives.length - 1];
  const asOf = `Researched by Claude on ${day(r.createdAt)}${lastDive ? ` · latest deep dive ${day(lastDive)}` : ''}`;
  const title = `${r.name} (${r.ticker})`;

  const lines: string[] = [];
  if (note) lines.push(`“${note}”`, '');
  lines.push(title + (r.exchange ? ` · ${r.exchange}` : ''));
  if (r.whatTheyDo) lines.push(clean(r.whatTheyDo));
  lines.push(clean(r.oneLiner), '', `100× fit: ${score}/10 — ${band.label.toLowerCase()} for the 100-bagger profile (not a rating of the company)`);
  if (reasons.length) {
    lines.push('', 'Why it could win:', ...reasons.map((x) => `• ${x}`));
    lines.push('', 'Why it could go wrong:', ...risks.map((x) => `• ${x}`));
  } else {
    lines.push('', 'The research doesn’t list both sides yet — worth reading the full report first.');
  }
  if (rethink) lines.push('', `Claude would rethink it if: ${rethink}`);
  if (question) lines.push('', question);
  lines.push('', `${asOf}. ${TAKE_FOOTER}`);

  return { title, fit: { score, band: band.label }, reasons, risks, rethink, note, question, asOf, footer: TAKE_FOOTER, text: lines.join('\n') };
}
