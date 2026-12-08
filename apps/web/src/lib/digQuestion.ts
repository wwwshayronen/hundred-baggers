import {
  answeredBy, answers, DIG_ANGLES, goalIndex, goalQuestion, MAX_GOAL_QUESTIONS,
  type Chapter, type DigAngle, type DigQuestion, type Report,
} from '@hb/shared';
import { readyToDecide, shortDate } from './deepDives.ts';

/**
 * "What should Claude dig into?" — when you're not sure about a stock, you say what you're unsure about,
 * and the next deep dive answers that question instead of a random angle.
 */
export type DigChoice = DigQuestion | 'any';

/** Each angle as the question a beginner would actually ask, plus what Claude looks at to answer it. */
export const DIG_QUESTIONS: Record<DigAngle, { q: string; hint: string }> = {
  management: { q: 'Who runs it — can I trust them?', hint: 'The bosses’ track record, how they’re paid, and whether they buy or sell shares' },
  moat: { q: 'Could a bigger rival crush it?', hint: 'Who else sells the same thing, and what stops customers from switching' },
  bear: { q: 'What’s the worst that could happen?', hint: 'The strongest case against it, argued as hard as a doubter would' },
  customers: { q: 'Do customers stay and pay more?', hint: 'Who buys, how many stay each year, and whether each one earns money' },
  valuation: { q: 'Is the price fair for what it could become?', hint: 'What it would need to earn to grow 10× or 100× from today’s price' },
  news: { q: 'What’s new in the latest results?', hint: 'The newest quarterly numbers, filings and news since the research' },
};

export const ANY_QUESTION = { q: 'Not sure — let Claude choose', hint: 'Claude picks the angle the research hasn’t covered that matters most' };

export const GOAL_HINT = 'Claude checks it against the latest results';

export interface DigOption {
  key: DigChoice; q: string; hint: string;
  /** `company`: about this company's own plan (its "must go right" list); `general`: the six angles any stock has. */
  group: 'company' | 'general' | 'any';
  /** Date a deep dive already looked at this. */
  coveredOn?: string;
}

/** The report's "must go right" items, as plain text the questions can quote. */
type Goals = readonly string[] | undefined;

/**
 * "Fuel cards reach 20% of sales by 2030." → "Still on track: Fuel cards reach 20% of sales by 2030?"
 * The item keeps its own capitals — it may start with a company or product name.
 */
export function goalText(item: string): string {
  return `Still on track: ${item.trim().replace(/[.!?;:,\s]+$/, '')}?`;
}

/** When an earlier deep dive (day 2+) already looked at this — its `angle` (or title for older dives), or the goal it checked. */
export function coveredOn(chapters: Chapter[], key: DigQuestion): string | undefined {
  const hit = chapters.find((c) => answers(c, key));
  return hit ? shortDate(hit.date) : undefined;
}

/**
 * Your question while it still waits for its answer. Once a deep dive on that angle arrives after you asked,
 * it's answered — the next dive is Claude's choice until you ask again (the server counts it the same way).
 */
export function pendingQuestion(r: Pick<Report, 'status' | 'question' | 'decidedAt' | 'chapters'>): DigQuestion | undefined {
  if (r.status !== 'researching' || !r.question) return undefined;
  return answeredBy(r.question, r.decidedAt, r.chapters) ? undefined : r.question;
}

/** Your question once a deep dive has answered it (while you're still researching the stock). */
export interface Answered { question: DigQuestion; chapter: Chapter }
export function answeredQuestion(r: Pick<Report, 'status' | 'question' | 'decidedAt' | 'chapters'>): Answered | undefined {
  if (r.status !== 'researching' || !r.question) return undefined;
  const chapter = answeredBy(r.question, r.decidedAt, r.chapters);
  return chapter ? { question: r.question, chapter } : undefined;
}

/** "today" / "yesterday" / "on Dec 8" for a chapter date, as seen on `now` (local calendar day). */
export function answeredWhen(date: string, now: Date = new Date()): string {
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const iso = date.slice(0, 10);
  if (iso === day(now)) return 'today';
  if (iso === day(new Date(now.getTime() - 864e5))) return 'yesterday';
  return `on ${shortDate(iso)}`;
}

/**
 * Why to nudge toward a decision now: your own question just got answered (the strongest moment),
 * or a couple of deep dives have piled up (research never removes every doubt).
 */
export function readyReason(r: Pick<Report, 'status' | 'question' | 'decidedAt' | 'chapters'>): 'answered' | 'dives' | undefined {
  if (answeredQuestion(r)) return 'answered';
  return readyToDecide(r) ? 'dives' : undefined;
}

/**
 * The choices, in the order a beginner should see them: first questions about *this* company's plan
 * (its "must go right" list — "Still on track: …?"), then the six angles any stock has. Within each group,
 * things nobody has looked at come first, then ones already covered (still askable — "dig deeper" is fine);
 * "let Claude choose" is always last.
 */
export function digOptions(chapters: Chapter[], goals: Goals = []): DigOption[] {
  const openFirst = (xs: DigOption[]) => [...xs.filter((o) => !o.coveredOn), ...xs.filter((o) => o.coveredOn)];
  const company: DigOption[] = (goals ?? []).slice(0, MAX_GOAL_QUESTIONS).flatMap((item, i) => {
    if (!item?.trim()) return [];
    const key = goalQuestion(i);
    return [{ key, q: goalText(item), hint: GOAL_HINT, group: 'company' as const, coveredOn: coveredOn(chapters, key) }];
  });
  const general: DigOption[] = DIG_ANGLES.map((key) => ({ key, ...DIG_QUESTIONS[key], group: 'general' as const, coveredOn: coveredOn(chapters, key) }));
  return [...openFirst(company), ...openFirst(general), { key: 'any', ...ANY_QUESTION, group: 'any' }];
}

/**
 * The question in words; no question = Claude's choice. A goal question quotes the report's own item —
 * pass the report's `mustGoRight` (without it, or if the item is gone, it reads as a generic on-track check).
 */
export function questionText(q: DigChoice | null | undefined, goals?: Goals): string {
  if (!q || q === 'any') return 'Whatever matters most next';
  const g = goalIndex(q);
  if (g !== undefined) {
    const item = goals?.[g];
    return item?.trim() ? goalText(item) : 'Is the plan still on track?';
  }
  return DIG_QUESTIONS[q as DigAngle]?.q ?? 'Whatever matters most next';
}

/** The question a deep dive answered, in words: the goal it checked, else its angle; undefined for older dives. */
export function chapterQuestion(c: Pick<Chapter, 'angle' | 'goal'>, goals?: Goals): string | undefined {
  if (c.goal !== undefined) return questionText(goalQuestion(c.goal), goals);
  return c.angle ? DIG_QUESTIONS[c.angle]?.q : undefined;
}

/** The choice to store: 'any' and unknown values store nothing (Claude decides). */
export const storedQuestion = (c: DigChoice | null | undefined): DigQuestion | undefined => (c && c !== 'any' ? c : undefined);

/** `changed`: replacing a question still waiting for its answer (a new question after an answer is not a change). */
export function digToast(ticker: string, q: DigChoice | null | undefined, changed: boolean, goals?: Goals): string {
  const asked = q && q !== 'any' ? questionText(q, goals) : undefined;
  if (changed) return asked ? `Question changed — tomorrow: “${asked}”` : `Question changed — Claude chooses the angle for ${ticker}`;
  return asked
    ? `Tomorrow Claude digs into ${ticker}: “${asked}”`
    : `Tomorrow you get a deep dive on ${ticker} instead of a new pick`;
}
