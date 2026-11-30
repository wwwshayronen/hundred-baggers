import type { Report } from '@hb/shared';

/**
 * Helpers for "why I bought it" — the investor's own thesis, written when adding a stock
 * and re-read later on the My 10 check-up.
 */

const MAX_IDEA = 70;

/** Trims a sentence for a chip: no trailing full stop, cut on a word boundary. */
export function shortIdea(text: string, max = MAX_IDEA): string {
  const t = text.trim().replace(/\s+/g, ' ').replace(/[.。]+$/, '');
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[,;:\s]+$/, '')}…`;
}

/**
 * Up to `n` one-tap reasons drawn from the research: the checklist points that passed
 * (the concrete facts), then the first "must go right" (what you're betting on).
 */
export function thesisIdeas(report: Pick<Report, 'checklist' | 'mustGoRight'>, n = 4): string[] {
  const facts = report.checklist.filter((c) => c.status === 'pass' && c.note.trim()).map((c) => shortIdea(c.note));
  const bet = report.mustGoRight[0] ? [`Betting on: ${shortIdea(report.mustGoRight[0]).replace(/^./, (c) => c.toLowerCase())}`] : [];
  const out: string[] = [];
  for (const idea of [...facts.slice(0, n - bet.length), ...bet, ...facts.slice(n - bet.length)]) {
    if (!out.includes(idea)) out.push(idea);
    if (out.length === n) break;
  }
  return out;
}

/** Adds an idea to the note as its own sentence, unless it's already there. */
export function appendIdea(note: string, idea: string): string {
  const base = note.trim();
  if (!base) return `${idea}.`;
  if (base.toLowerCase().includes(idea.toLowerCase())) return note;
  const sep = /[.!?…]$/.test(base) ? ' ' : '. ';
  return `${base}${sep}${idea}.`;
}

/** "3 months", "1 year 2 months" — how long you've held a stock. */
export function heldFor(addedAt: string, now = Date.now()): string {
  const days = Math.max(0, Math.floor((now - new Date(addedAt).getTime()) / 864e5));
  if (days < 1) return 'today';
  if (days < 31) return days === 1 ? '1 day' : `${days} days`;
  const months = Math.floor(days / 30.44);
  if (months < 12) return months === 1 ? '1 month' : `${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y} year${y > 1 ? 's' : ''}${m ? ` ${m} month${m > 1 ? 's' : ''}` : ''}`;
}
