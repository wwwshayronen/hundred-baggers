import { answeredBy, chapterAngles, DIG_ANGLES, type Chapter, type DigAngle, type Report } from '@hb/shared';
import { readyToDecide, shortDate } from './deepDives.ts';

/**
 * "What should Claude dig into?" — when you're not sure about a stock, you say what you're unsure about,
 * and the next deep dive answers that question instead of a random angle.
 */
export type DigChoice = DigAngle | 'any';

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

export interface DigOption { key: DigChoice; q: string; hint: string; /** Date a deep dive already looked at this. */ coveredOn?: string }

/** When an earlier deep dive (day 2+) already looked at this angle — its `angle`, or its title for older dives. */
export function coveredOn(chapters: Chapter[], key: DigAngle): string | undefined {
  const hit = chapters.find((c) => chapterAngles(c).includes(key));
  return hit ? shortDate(hit.date) : undefined;
}

/**
 * Your question while it still waits for its answer. Once a deep dive on that angle arrives after you asked,
 * it's answered — the next dive is Claude's choice until you ask again (the server counts it the same way).
 */
export function pendingQuestion(r: Pick<Report, 'status' | 'question' | 'decidedAt' | 'chapters'>): DigAngle | undefined {
  if (r.status !== 'researching' || !r.question) return undefined;
  return answeredBy(r.question, r.decidedAt, r.chapters) ? undefined : r.question;
}

/** Your question once a deep dive has answered it (while you're still researching the stock). */
export interface Answered { question: DigAngle; chapter: Chapter }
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
 * The choices, in the order a beginner should see them: angles nobody has looked at yet first,
 * then ones already covered (still askable — "dig deeper" is fine), then "let Claude choose".
 */
export function digOptions(chapters: Chapter[]): DigOption[] {
  const all = DIG_ANGLES.map((key) => ({ key, ...DIG_QUESTIONS[key], coveredOn: coveredOn(chapters, key) }));
  return [...all.filter((o) => !o.coveredOn), ...all.filter((o) => o.coveredOn), { key: 'any', ...ANY_QUESTION }];
}

/** The question in a sentence-friendly form; no question = Claude's choice. */
export function questionText(q: DigChoice | null | undefined): string {
  return q && q !== 'any' ? DIG_QUESTIONS[q].q : 'Whatever matters most next';
}

/** The choice to store: 'any' and unknown values store nothing (Claude decides). */
export const storedQuestion = (c: DigChoice | null | undefined): DigAngle | undefined => (c && c !== 'any' ? c : undefined);

/** `changed`: replacing a question still waiting for its answer (a new question after an answer is not a change). */
export function digToast(ticker: string, q: DigChoice | null | undefined, changed: boolean): string {
  if (changed) return q && q !== 'any' ? `Question changed — tomorrow: “${DIG_QUESTIONS[q].q}”` : `Question changed — Claude chooses the angle for ${ticker}`;
  return q && q !== 'any'
    ? `Tomorrow Claude digs into ${ticker}: “${DIG_QUESTIONS[q].q}”`
    : `Tomorrow you get a deep dive on ${ticker} instead of a new pick`;
}
