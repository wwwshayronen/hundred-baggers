import type { Report } from '@hb/shared';
import { shortDate } from './deepDives.ts';
import { tickerList } from './digPause.ts';
import { NOTIFY_TZ, localDay, notifyInstant, clockTime } from './notify.ts';

/*
 * What Today should say about the day — so the heading is always true.
 *
 * Four kinds of day: a new pick; a deep-dive day (you asked Claude to keep digging, so there is no new pick); a day
 * where nothing new has come (the newest research is older, and is called what it is); and a brand-new account.
 * Pure — the clock and the time zone are passed in.
 */

const DAY = 864e5;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type Dive = Pick<Report, 'id' | 'ticker' | 'status'>;

export interface DayInput {
  hasPick: boolean;
  /** The pick's report id: when it's the stock being researched, Your call under it already says picks are paused. */
  pickId?: string;
  /** The day the research on Today is from (YYYY-MM-DD). Null: no research at all yet. */
  date: string | null;
  /** Reports whose new deep dive arrived on `date`. */
  diveIds: readonly string[];
  deepDives: readonly Dive[];
}

export interface DayState {
  /** What leads the screen. `none`: there is research in the account, but nothing to lead with. */
  lead: 'pick' | 'dives' | 'first' | 'none';
  heading: string;
  /** The line under the heading; null on an ordinary day with a new pick. */
  note: string | null;
  /** Reports shown as the lead (dive days only). */
  leadIds: string[];
  /** Nothing newer is expected right now. False → keep checking for new research. */
  fresh: boolean;
  /** When the next research comes, in the viewer's time: "at 9:00", "tomorrow at 9:00". */
  next: string;
}

const dayNumber = (ymd: string) => Math.round(Date.parse(`${ymd}T12:00:00Z`) / DAY);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "today" / "yesterday" / "Sunday" (this past week) / "Dec 4". */
export function dayName(date: string, today: string): string {
  const ago = dayNumber(today) - dayNumber(date);
  if (ago <= 0) return 'today';
  if (ago === 1) return 'yesterday';
  if (ago < 7) return WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]!;
  return shortDate(date);
}

/** "Today’s pick", "Sunday’s deep dive", "Pick from Dec 4". */
function headingFor(what: string, date: string, today: string): string {
  const name = dayName(date, today);
  return /\d/.test(name) ? `${capital(what)} from ${name}` : `${capital(name)}’s ${what}`;
}

/** When the next research comes. Once the day's research is here, that's the next morning's, even before 9:00. */
function nextResearch(date: string | null, now: Date, tz: string): string {
  const arrived = !!date && date >= localDay(NOTIFY_TZ, now);
  const todays = notifyInstant(now);
  const at = !arrived && now < todays ? todays : notifyInstant(new Date(now.getTime() + DAY));
  const days = dayNumber(localDay(tz, at)) - dayNumber(localDay(tz, now));
  const time = clockTime(tz, at);
  return days <= 0 ? `at ${time}` : days === 1 ? `tomorrow at ${time}` : `on ${WEEKDAYS[new Date(`${localDay(tz, at)}T12:00:00Z`).getUTCDay()]} at ${time}`;
}

export function todayState(d: DayInput, now: Date, tz: string): DayState {
  const next = nextResearch(d.date, now, tz);
  if (!d.date && !d.hasPick && !d.deepDives.length) {
    return { lead: 'first', heading: 'Welcome', note: null, leadIds: [], fresh: false, next };
  }

  const today = localDay(tz, now);
  const date = d.date ?? today;
  const fresh = !!d.date && date >= today;
  // Past 9:00 and still nothing for today: it may be late, so don't promise a time.
  const late = !fresh && now >= notifyInstant(now) && date < localDay(NOTIFY_TZ, now);
  const waiting = fresh ? null
    : late ? 'No new research yet today. It’ll show up here when it’s ready.'
    : `The next research arrives ${next}.`;

  const digging = d.deepDives.filter((r) => r.status === 'researching');
  const names = tickerList(digging.map((r) => r.ticker));
  const paused = `New picks are paused while Claude digs into ${names}. They come back once you decide.`;
  const withWait = (line: string) => (waiting ? `${waiting} ${line}` : line);

  if (d.hasPick) {
    const elsewhere = digging.some((r) => r.id !== d.pickId);
    // Today's pick is here, so the pause hasn't been felt yet: say it's coming.
    const pause = fresh ? `This is the last new pick for now: Claude is digging into ${names}. New picks come back once you decide.` : paused;
    return { lead: 'pick', heading: headingFor('pick', date, today), note: elsewhere ? withWait(pause) : waiting, leadIds: [], fresh, next };
  }

  const lead = d.deepDives.filter((r) => d.diveIds.includes(r.id));
  if (!lead.length) return { lead: 'none', heading: 'Today', note: digging.length ? withWait(paused) : waiting, leadIds: [], fresh, next };

  const picks = digging.length
    ? paused
    : 'You’ve made your call, so new picks are back with the next research.';
  return {
    lead: 'dives',
    heading: headingFor(lead.length === 1 ? 'deep dive' : 'deep dives', date, today),
    note: fresh && !digging.length ? `You’ve made your call, so new picks are back ${next}.` : withWait(picks),
    leadIds: lead.map((r) => r.id),
    fresh,
    next,
  };
}
