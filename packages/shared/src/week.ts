import type { Chapter, DigQuestion } from './index.ts';
import { answers } from './index.ts';
import type { MorningNote, MorningTip } from './morning.ts';
import { MORNING_BODY_MAX, clip } from './morning.ts';
import type { TipVerdict } from './tips.ts';

/*
 * "Your week" — the Sunday 9:00 note for people who chose one note a week instead of a daily one.
 *
 * It sums up the last 7 days in a few plain lines, most personal first:
 *   answers to your questions → tips Claude looked into → calls ready to look back on → new deep dives on stocks you
 *   follow → the week's new picks.
 * Pure — the server's 9:00 job and Setup's preview both build it here, so they never disagree. Never advice: it
 * says what's new and where to read it, nothing about buying or selling.
 */

const DAY = 864e5;
export const WEEK_DAYS = 7;

/* ---------- Look-back due rule (shared by the app and the 9:00 job) ---------- */

/** A call becomes worth a look-back once it's this old. */
export const LOOK_AFTER_DAYS = 30;
/** A stock you still own comes back for another look this long after your last one. */
export const LOOK_AGAIN_DAYS = 90;

export type CallKind = 'added' | 'watchlist' | 'passed' | 'sold';
export interface CallRef { id: string; kind: CallKind; at: string }
export interface ReviewRef { at: string; callAt: string; kind: CallKind }

const days = (from: string, now: Date) => Math.max(0, Math.floor((now.getTime() - Date.parse(from)) / DAY));

/** Is this call ready for a look-back? A month old, and not looked at since (stocks you own: again every 90 days). */
export function isLookBackDue(call: CallRef, last: ReviewRef | undefined, now = new Date()): boolean {
  if (days(call.at, now) < LOOK_AFTER_DAYS) return false;
  if (!last || last.callAt !== call.at || last.kind !== call.kind) return true;
  return call.kind === 'added' && days(last.at, now) >= LOOK_AGAIN_DAYS;
}

/* ---------- What happened this week ---------- */

export interface WeekStock { reportId: string; ticker: string }

export interface WeekInput {
  /** Stocks where a deep dive this week answered the question you asked. */
  answered: WeekStock[];
  /** Other stocks you follow that got a new deep dive this week. */
  dives: WeekStock[];
  /** Tips Claude answered this week. */
  tips: MorningTip[];
  /** The week's new picks, newest first. */
  picks: { id: string; ticker: string }[];
  /** Calls ready for a look-back now. */
  lookBacks: number;
}

/** A stock you asked Claude to keep researching, with its chapters and your question. */
export interface FollowedStock extends WeekStock {
  chapters: Pick<Chapter, 'day' | 'title' | 'angle' | 'goal' | 'date' | 'addedAt'>[];
  asked?: DigQuestion;
}

export interface WeekTip {
  key: string;
  query: string;
  name?: string;
  ticker?: string;
  verdict: TipVerdict;
  answeredAt?: string;
}

/** Start of the summary's window: 7 days before `now`. */
export const weekStart = (now: Date) => new Date(now.getTime() - WEEK_DAYS * DAY);

/** When a chapter reached people: its `addedAt`, else the morning after its date (the run is early). */
const chapterTime = (c: Pick<Chapter, 'date' | 'addedAt'>) =>
  (c.addedAt ? Date.parse(c.addedAt) : Date.parse(`${c.date.slice(0, 10)}T00:00:00Z`) + DAY);

/**
 * Sort what happened in the last 7 days into the summary's groups. `since` moves the start of the window (Today's
 * "Since your last visit" uses the same sorting from your previous visit instead of a week ago).
 */
export function weekInput(o: {
  followed?: readonly FollowedStock[];
  tips?: readonly WeekTip[];
  picks?: readonly { id: string; ticker: string; createdAt: string }[];
  lookBacks?: number;
  now?: Date;
  since?: Date;
}): WeekInput {
  const now = o.now ?? new Date();
  const since = (o.since ?? weekStart(now)).getTime();
  const inWeek = (t: number) => Number.isFinite(t) && t > since && t <= now.getTime();
  const answered: WeekStock[] = [];
  const dives: WeekStock[] = [];
  const seen = new Set<string>();
  for (const f of o.followed ?? []) {
    if (seen.has(f.reportId)) continue;
    seen.add(f.reportId);
    const fresh = f.chapters.filter((c) => c.day > 1 && inWeek(chapterTime(c)));
    if (!fresh.length) continue;
    const stock = { reportId: f.reportId, ticker: f.ticker };
    if (f.asked && fresh.some((c) => answers(c, f.asked!))) answered.push(stock);
    else dives.push(stock);
  }
  const tips = (o.tips ?? [])
    .filter((t) => t.answeredAt && inWeek(Date.parse(t.answeredAt)))
    .sort((a, b) => Date.parse(b.answeredAt!) - Date.parse(a.answeredAt!))
    .map(({ key, query, name, ticker, verdict }) => ({ key, query, verdict, ...(name ? { name } : {}), ...(ticker ? { ticker } : {}) }));
  const pickIds = new Set<string>();
  const picks = (o.picks ?? [])
    .filter((p) => inWeek(Date.parse(p.createdAt)) && !pickIds.has(p.id) && pickIds.add(p.id))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map(({ id, ticker }) => ({ id, ticker }));
  return { answered, dives, tips, picks, lookBacks: Math.max(0, Math.floor(o.lookBacks ?? 0)) };
}

/* ---------- The note ---------- */

/** "NWND", "NWND and TIDE", "NWND, TIDE and 2 more". */
export function names(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list[0]}, ${list[1]} and ${list.length - 2} more`;
}

const tipName = (t: MorningTip) => t.name ?? t.ticker ?? t.query;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const enc = encodeURIComponent;

interface Part {
  /** Short, after "Your week: ". */
  title: string;
  /** The same thing as a line in the body. */
  line: string;
  /** The title already says everything the line does (one stock / one tip), so the body needn't repeat it. */
  whole: boolean;
  url: string;
}

/** Each group as a short headline (when it leads) and a line (when it rides along). Most personal first. */
function parts(w: WeekInput): Part[] {
  const out: Part[] = [];
  const a = w.answered;
  if (a.length) {
    const who = names(a.map((s) => s.ticker));
    out.push({
      title: a.length === 1 ? `your question on ${who} answered` : `${a.length} of your questions answered`,
      line: a.length === 1 ? `your question on ${who} answered` : `answers on ${who}`,
      whole: a.length === 1,
      url: a.length === 1 ? `/#/report/${enc(a[0]!.reportId)}/dives` : '/#/today',
    });
  }
  const t = w.tips;
  if (t.length) {
    out.push({
      title: t.length === 1 ? `Claude looked into ${tipName(t[0]!)}` : `${t.length} tips looked into`,
      line: t.length === 1 ? `a tip answer on ${tipName(t[0]!)}` : `tip answers on ${names(t.map(tipName))}`,
      whole: t.length === 1,
      url: t.length === 1 ? `/#/tips/${enc(t[0]!.key)}` : '/#/tips',
    });
  }
  if (w.lookBacks > 0) {
    const text = `${w.lookBacks} ${plural(w.lookBacks, 'call', 'calls')} to look back on`;
    out.push({ title: text, line: text, whole: true, url: '/#/lookback' });
  }
  const d = w.dives;
  if (d.length) {
    const who = names(d.map((s) => s.ticker));
    out.push({
      title: d.length === 1 ? `a new deep dive on ${who}` : `new deep dives on ${d.length} stocks`,
      line: `${plural(d.length, 'a new deep dive', 'new deep dives')} on ${who}`,
      whole: d.length === 1,
      url: d.length === 1 ? `/#/report/${enc(d[0]!.reportId)}/dives` : '/#/today',
    });
  }
  const p = w.picks;
  if (p.length) {
    out.push({
      title: p.length === 1 ? `a new pick, ${p[0]!.ticker}` : `${p.length} new picks`,
      line: p.length === 1 ? `a new pick, ${p[0]!.ticker}` : `${p.length} new picks (${names(p.map((x) => x.ticker))})`,
      whole: p.length === 1,
      url: p.length === 1 ? `/#/report/${enc(p[0]!.id)}` : '/#/history',
    });
  }
  return out;
}

/** Is there anything of *yours* in it (not only new picks)? */
export const weekIsPersonal = (w: WeekInput) => !!(w.answered.length || w.tips.length || w.lookBacks || w.dives.length);

/** The Sunday note, or null when nothing at all happened this week. */
export function weeklyNote(w: WeekInput): MorningNote | null {
  const all = parts(w);
  const [lead, ...rest] = all;
  if (!lead) return null;
  const lines = [...(lead.whole ? [] : [lead.line]), ...rest.map((r) => r.line)];
  const body = !lines.length
    ? 'That’s your week — tap to read it.'
    : `${lead.whole ? 'Also: ' : ''}${lines.join(' · ')}.`;
  return {
    kind: 'week',
    title: `Your week: ${lead.title}`,
    body: clip(cap(body), MORNING_BODY_MAX),
    // One thing → open it; several → Today, where the newest of each is waiting.
    url: rest.length ? '/#/today' : lead.url,
    tag: 'weekly-summary',
  };
}
