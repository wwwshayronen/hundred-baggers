import type { Report, StoryCheck } from '@hb/shared';
import type { Answers } from './checkPlan.ts';
import { checkTiming, inWords, verdict } from './storyCheck.ts';

/**
 * What a stock in your 10 says about itself before you open anything: where its check-up stands and what the research
 * added since you last looked. One line each, for the rows of its sheet. Pure; HoldingSheet renders it.
 */
export interface HoldingLine {
  text: string;
  /** due: it's waiting on you. good / ok / bad: how your last check-up came out. new: something to read, good or bad. */
  tone: 'due' | 'new' | 'good' | 'ok' | 'bad' | 'none';
}

type Held = { addedAt: string; storyCheck?: StoryCheck };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });

/** The check-up row. `draft`: answers left half-way on this device. Null when the research gives nothing to check. */
export function checkLine(h: Held, r: Pick<Report, 'mustGoRight' | 'killSwitches'>, draft: Answers | null, now = Date.now()): HoldingLine | null {
  const total = r.mustGoRight.length + r.killSwitches.length;
  if (!total) return null;
  if (draft) {
    const done = [...draft.keep, ...draft.rethink].filter(Boolean).length;
    return { tone: 'due', text: done === total ? 'All answered, not saved yet' : `${done} of ${total} answered · carry on` };
  }
  const t = checkTiming(h, now);
  const last = h.storyCheck ? verdict(h.storyCheck) : null;
  if (t.due) return { tone: 'due', text: !t.lastAt ? 'Due now · not checked yet' : `Due now · last checked ${shortDate(t.lastAt)}` };
  if (!t.lastAt) return { tone: 'none', text: `First check ${inWords(t.dueInDays)}, or do it now` };
  return last
    ? { tone: last.tone, text: `${last.title} · checked ${shortDate(t.lastAt)}` }
    : { tone: 'none', text: `Checked ${shortDate(t.lastAt)} · next ${inWords(t.dueInDays)}` };
}

/** The research row: the newest deep dive, and whether it came after your last check-up (or after you bought it). */
export function researchLine(h: Held, r: Pick<Report, 'chapters'>): HoldingLine {
  const at = (c: Report['chapters'][number]) => c.addedAt ?? c.date;
  const dives = r.chapters.filter((c) => c.day > 1).sort((a, b) => at(a).localeCompare(at(b)));
  const newest = dives.at(-1);
  if (!newest) return { tone: 'none', text: 'The story, the numbers and the risks' };
  const from = h.storyCheck?.at ?? h.addedAt;
  // By day: some dives only carry a date, and one from the day you looked may be the one you read.
  const fresh = dives.filter((c) => at(c).slice(0, 10) > from.slice(0, 10)).length;
  if (!fresh) return { tone: 'none', text: `Last deep dive ${shortDate(`${newest.date}T12:00:00`)}` };
  return { tone: 'new', text: `${fresh} new deep dive${fresh === 1 ? '' : 's'} since ${h.storyCheck ? 'your last check-up' : 'you bought it'}` };
}
