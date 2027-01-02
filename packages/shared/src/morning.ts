import type { Chapter, DigQuestion, Report } from './index.ts';
import { answers } from './index.ts';
import type { TipVerdict } from './tips.ts';
import { weeklyNote, type WeekInput } from './week.ts';

/*
 * The 9:00 morning note, about *you* first.
 *
 * One notification a day. It leads with the thing that's most yours:
 *   1. a deep dive that answered the question you asked Claude ("Claude answered your question on NWND"),
 *   2. a tip you asked Claude to look into ("Claude looked into Acme for you"),
 *   3. any other deep dive on a stock you asked about,
 *   4. today's new pick.
 * Whatever else is ready rides along in one short "Also:" line, so nothing is a second notification.
 * Tapping opens the exact place (the dive, the tip's answer, or Today). Pure — used by the server's 9:00 job and
 * by Setup's preview, so what you see there is what you'll get.
 */

/** `week` is the Sunday summary for people who chose one note a week (see `weeklyNote`). */
export type MorningKind = 'question' | 'tip' | 'dive' | 'pick' | 'week';

export interface MorningDive {
  reportId: string;
  ticker: string;
  /** The newest chapter (the one added today). */
  chapter: Pick<Chapter, 'day' | 'title' | 'angle' | 'goal' | 'answer'>;
  /** The question this person asked Claude about this stock, if any. */
  asked?: DigQuestion;
}

export interface MorningTip {
  key: string;
  /** What they typed, used when Claude couldn't name the company. */
  query: string;
  name?: string;
  ticker?: string;
  verdict: TipVerdict;
}

export interface MorningInput {
  pick?: Pick<Report, 'id' | 'ticker' | 'fitScore' | 'oneLiner'>;
  dives?: MorningDive[];
  /** Tip answers that arrived since the last note and haven't been opened. */
  tips?: MorningTip[];
}

export interface MorningNote {
  kind: MorningKind;
  title: string;
  body: string;
  /** Where tapping it goes (hash route on the app's origin). */
  url: string;
  tag: string;
}

/** Push bodies show ~2–4 lines; keep the lead short enough that "Also:" still fits. */
export const MORNING_BODY_MAX = 150;

/** Cut at a word boundary with an ellipsis. */
export function clip(text: string, max = MORNING_BODY_MAX): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[\s,.;:—–-]+$/, '')}…`;
}

const tipName = (t: MorningTip) => t.name ?? t.ticker ?? t.query;

/** The first sentence the person reads about their tip — about the company's fit, never a buy/sell call. */
const TIP_BODY: Record<TipVerdict, (t: MorningTip) => string> = {
  researched: (t) => `It could fit the 100-bagger profile — Claude wrote up the research${t.ticker ? ` on ${t.ticker}` : ''}.`,
  'not-a-fit': () => 'Not a fit for the 100-bagger profile — the answer says why.',
  'not-found': (t) => `Claude couldn’t find “${t.query}”. Trying its ticker usually works.`,
};

const enc = encodeURIComponent;
const diveUrl = (d: MorningDive) => `/#/report/${enc(d.reportId)}/dives`;

/** Did today's dive answer what this person asked? */
export const answeredToday = (d: MorningDive) => !!d.asked && d.chapter.day > 1 && answers(d.chapter, d.asked);

/** Ordered, most personal first. */
function items(input: MorningInput) {
  const dives = input.dives ?? [];
  const answered = dives.filter(answeredToday);
  const otherDives = dives.filter((d) => !answeredToday(d));
  return { answered, tips: input.tips ?? [], otherDives, pick: input.pick };
}

/** "Also: today's pick KITS · a tip answer on Acme · 2 more deep dives". Empty when nothing else is ready. */
function alsoLine(parts: string[]): string {
  return parts.length ? `Also: ${parts.join(' · ')}.` : '';
}

const count = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

export function morningNote(input: MorningInput): MorningNote | null {
  const { answered, tips, otherDives, pick } = items(input);
  const tag = 'daily-report';

  // Everything that's ready, as short "also" phrases — the lead is removed below.
  const alsoFor = (skip: { answered?: number; tips?: number; dives?: number; pick?: boolean }) => {
    const out: string[] = [];
    const a = answered.length - (skip.answered ?? 0);
    if (a > 0) out.push(count(a, `your question on ${answered[answered.length - a]!.ticker} answered`, 'more of your questions answered'));
    const t = tips.length - (skip.tips ?? 0);
    if (t > 0) out.push(count(t, `a tip answer on ${tipName(tips[tips.length - t]!)}`, 'more tip answers'));
    const d = otherDives.length - (skip.dives ?? 0);
    if (d > 0) out.push(count(d, `a new deep dive on ${otherDives[otherDives.length - d]!.ticker}`, 'more deep dives'));
    if (pick && !skip.pick) out.push(`today’s pick, ${pick.ticker}`);
    return out;
  };
  const withAlso = (lead: string, also: string[]) => {
    const line = alsoLine(also);
    if (!line) return clip(lead);
    return `${clip(lead, Math.max(60, MORNING_BODY_MAX - line.length - 1))}\n${line}`;
  };

  if (answered[0]) {
    const d = answered[0];
    const lead = d.chapter.answer ?? d.chapter.title;
    return {
      kind: 'question', tag,
      title: `Claude answered your question on ${d.ticker}`,
      body: withAlso(lead, alsoFor({ answered: 1 })),
      url: diveUrl(d),
    };
  }
  if (tips[0]) {
    const t = tips[0];
    return {
      kind: 'tip', tag,
      title: `Claude looked into ${tipName(t)} for you`,
      body: withAlso(TIP_BODY[t.verdict](t), alsoFor({ tips: 1 })),
      url: `/#/tips/${enc(t.key)}`,
    };
  }
  if (otherDives[0]) {
    const d = otherDives[0];
    return {
      kind: 'dive', tag,
      title: `Deep dive day ${d.chapter.day}: ${d.ticker}`,
      body: withAlso(d.chapter.answer ?? d.chapter.title, alsoFor({ dives: 1 })),
      url: diveUrl(d),
    };
  }
  if (pick) {
    return {
      kind: 'pick', tag,
      title: `Today’s pick: ${pick.ticker} · fit ${pick.fitScore}/10`,
      body: clip(pick.oneLiner),
      url: '/#/today',
    };
  }
  return null;
}

/*
 * What the 9:00 note may tell you about — your choice, saved as `morning` on `users/{uid}`.
 *   all    — your things first, otherwise today's pick (the default),
 *   mine   — only your things: answers, tip answers and dives on stocks you follow. A morning with only a new pick
 *            sends nothing; when something of yours is ready, the pick may still ride along on the "Also:" line,
 *   weekly — one note on Sunday morning instead of a daily one.
 */
export type MorningChoice = 'all' | 'mine' | 'weekly';
export const MORNING_CHOICES: readonly MorningChoice[] = ['all', 'mine', 'weekly'];
export const DEFAULT_MORNING_CHOICE: MorningChoice = 'all';
export const isMorningChoice = (v: unknown): v is MorningChoice => MORNING_CHOICES.includes(v as MorningChoice);
/** Anything unknown or missing (older accounts) means the default. */
export const morningChoiceOf = (v: unknown): MorningChoice => (isMorningChoice(v) ? v : DEFAULT_MORNING_CHOICE);

/** 0 = Sunday, like `Date#getDay`. */
export const WEEKLY_DAY = 0;

/** Weekday (0 = Sunday) of a `YYYY-MM-DD` date, independent of the machine's time zone. */
export const weekdayOf = (ymd: string) => new Date(`${ymd}T12:00:00Z`).getUTCDay();

/** Does this choice send anything on that weekday at all? Lets the 9:00 job skip reading a user's data. */
export const sendsOn = (choice: MorningChoice, weekday: number) => choice !== 'weekly' || weekday === WEEKLY_DAY;

/**
 * The note for this person's choice, or null when their choice means no notification today.
 * `weekly` sends on Sunday only: the week's summary (`weeklyNote`) when `week` is given, else the usual note.
 */
export function morningNoteFor(input: MorningInput, choice: MorningChoice, weekday: number, week?: WeekInput): MorningNote | null {
  if (!sendsOn(choice, weekday)) return null;
  if (choice === 'weekly' && week) return weeklyNote(week);
  const note = morningNote(input);
  if (choice === 'mine' && note?.kind === 'pick') return null;
  return note;
}
