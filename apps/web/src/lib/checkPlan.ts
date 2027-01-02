import type { Report, StoryAnswer, StoryCheck } from '@hb/shared';
import { goalPlace, signalPlaces, type SignalPlace } from './riskGuide.ts';

/**
 * The order of a story check-up: one place to look at a time, with the questions it answers under it, so you open the
 * results once instead of hunting for each of nine questions. Pure logic; StoryCheckCard renders it.
 */
export type CheckList = 'keep' | 'rethink';
export interface CheckQuestion {
  list: CheckList;
  /** Position in the report's own list: answers are saved in that order. */
  i: number;
  text: string;
  /** Other places it can show up. */
  also: SignalPlace[];
}
export interface CheckStop { place: SignalPlace; questions: CheckQuestion[] }
export type Answers = { keep: (StoryAnswer | null)[]; rethink: (StoryAnswer | null)[] };

const PLACE_ORDER: SignalPlace[] = ['results', 'dealings', 'news'];

export function checkStops(r: Pick<Report, 'mustGoRight' | 'killSwitches'>): CheckStop[] {
  const all: (CheckQuestion & { place: SignalPlace })[] = [
    ...r.mustGoRight.map((text, i) => ({ list: 'keep' as const, i, text, place: goalPlace(text), also: [] })),
    ...r.killSwitches.map((text, i) => {
      const [place = 'news', ...also] = signalPlaces(text);
      return { list: 'rethink' as const, i, text, place, also };
    }),
  ];
  return PLACE_ORDER
    .map((place) => ({ place, questions: all.filter((q) => q.place === place).map(({ place: _, ...q }) => q) }))
    .filter((s) => s.questions.length > 0);
}

/** A web search that finds this place for this company. */
export function lookUpUrl(place: SignalPlace, r: Pick<Report, 'ticker' | 'name'>): string {
  const what = { results: 'latest results investor relations', dealings: `${r.ticker} insider trades`, news: `${r.ticker} stock news` }[place];
  return `https://www.google.com/search?q=${encodeURIComponent(`${r.name} ${what}`)}`;
}
export const LOOK_UP: Record<SignalPlace, string> = {
  results: 'Find its latest results', dealings: 'Search its insider trades', news: 'Search its news',
};

/** Questions here that "same as last time" can answer: still open, and you knew the answer last time. */
export function sameAsLast(stop: CheckStop, now: Answers, last: Answers): CheckQuestion[] {
  return stop.questions.filter((q) => {
    const before = last[q.list][q.i];
    return !now[q.list][q.i] && !!before && before !== 'unsure';
  });
}
export function fillSame(stop: CheckStop, now: Answers, last: Answers): Answers {
  const next = { keep: [...now.keep], rethink: [...now.rethink] };
  for (const q of sameAsLast(stop, now, last)) next[q.list][q.i] = last[q.list][q.i]!;
  return next;
}

/** Within this many days of a check-up, going back in is fixing an answer, not a new look. */
export const FIX_DAYS = 7;
export const isFix = (check: StoryCheck | undefined, now = Date.now()) => !!check && now - Date.parse(check.at) < FIX_DAYS * 864e5;

/**
 * A check-up sends you out of the app to look things up, so half-done answers are kept on this device until you
 * save or cancel. Only for the same holding, since the same last check-up, and for a month.
 */
export interface CheckDraft extends Answers { addedAt: string; since: string | null; at: string }
const DRAFT_DAYS = 30;
const isAnswer = (x: unknown) => x === null || x === 'good' || x === 'unsure' || x === 'bad';
const isAnswers = (x: unknown, n: number) => Array.isArray(x) && x.length === n && x.every(isAnswer);

export function readCheckDraft(
  raw: unknown, h: { addedAt: string; storyCheck?: StoryCheck }, r: Pick<Report, 'mustGoRight' | 'killSwitches'>, now = Date.now(),
): Answers | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<CheckDraft>;
  if (d.addedAt !== h.addedAt || d.since !== (h.storyCheck?.at ?? null)) return null;
  if (typeof d.at !== 'string' || !(now - Date.parse(d.at) < DRAFT_DAYS * 864e5)) return null;
  if (!isAnswers(d.keep, r.mustGoRight.length) || !isAnswers(d.rethink, r.killSwitches.length)) return null;
  const a = { keep: d.keep!, rethink: d.rethink! };
  return [...a.keep, ...a.rethink].some(Boolean) ? a : null;
}
