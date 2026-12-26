import {
  WEEKLY_DAY, morningNoteFor, weekInput, weeklyNote, type MorningChoice, type MorningDive, type MorningInput, type MorningKind,
  type MorningTip, type Report, type TipRequest, type WeekInput,
} from '@hb/shared';
import type { PushState } from './push.ts';

/*
 * Plain-words help for the 9:00 notification: when it really arrives where you live,
 * what it will say, what state this device is in and how to fix it.
 * Pure — no browser APIs — so it can be tested.
 */

/** Mirrors the server defaults (apps/server/src/config.ts → notifyAt / timezone). */
export const NOTIFY_AT = { hour: 9, minute: 0 };
export const NOTIFY_TZ = 'Asia/Jerusalem';

export type Platform = 'ios' | 'android' | 'desktop';

export function platformOf(ua: string, maxTouchPoints = 0, platform = ''): Platform {
  if (/iphone|ipad|ipod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1)) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

/** Minutes the zone is ahead of UTC at that instant. */
function offsetMinutes(tz: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Math.round((Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute')) - at.getTime()) / 60000);
}

/** The calendar day in that zone, as YYYY-MM-DD. */
export function localDay(tz: string, at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(at);
}

/** The instant of today's 9:00 notification (today = the day in Israel at `now`). */
export function notifyInstant(now: Date): Date {
  const [y, m, d] = localDay(NOTIFY_TZ, now).split('-').map(Number) as [number, number, number];
  const wall = Date.UTC(y, m - 1, d, NOTIFY_AT.hour, NOTIFY_AT.minute);
  let t = wall - offsetMinutes(NOTIFY_TZ, new Date(wall)) * 60000;
  t = wall - offsetMinutes(NOTIFY_TZ, new Date(t)) * 60000; // settle across a clock change
  return new Date(t);
}

export interface LocalTime {
  /** "9:00", "11:00 PM"-free 24h style: "23:00". */
  time: string;
  /** −1 = the evening before, 0 = same day, +1 = the next day. */
  dayShift: number;
  /** True when the user's clock already shows 9:00 (no conversion needed). */
  same: boolean;
  /** One plain line: "9:00 Israel time — that’s 8:00 where you are". */
  line: string;
}

/** "9:00" / "23:00" in that zone. */
export const clockTime = (tz: string, at: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', hour: 'numeric', minute: '2-digit' }).formatToParts(at);
  const v = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return `${Number(v('hour'))}:${v('minute')}`;
};

export function localNotifyTime(now: Date, userTz: string): LocalTime {
  const at = notifyInstant(now);
  const time = clockTime(userTz, at);
  const dayShift = Math.round((Date.parse(localDay(userTz, at)) - Date.parse(localDay(NOTIFY_TZ, at))) / 864e5);
  const same = dayShift === 0 && time === clockTime(NOTIFY_TZ, at);
  const when = dayShift < 0 ? ' the evening before' : dayShift > 0 ? ' the next day' : '';
  const line = same
    ? 'Every morning at 9:00, when the day’s research is ready.'
    : `Every day at 9:00 Israel time — that’s ${time}${when} where you are.`;
  return { time, dayShift, same, line };
}

/** The "when" line for your choice: a weekly note comes on Sundays only. */
export function whenLine(t: LocalTime, choice: MorningChoice): string {
  if (choice !== 'weekly') return t.line;
  return t.same ? 'Sundays at 9:00, with your week.' : t.line.replace(/^Every day/, 'Sundays').replace(/ the (evening before|next day)/, (m) => (m.includes('evening') ? ' on Saturday evening' : ' on Monday'));
}

export type Tone = 'good' | 'ok' | 'bad' | 'muted';

export interface NotifyStatus {
  label: string;
  tone: Tone;
  text: string;
  /** Numbered steps that get this device to "on" (empty when there's nothing to fix by hand). */
  steps: string[];
}

const DENIED_STEPS: Record<Platform, string[]> = {
  ios: [
    'Open your iPhone’s Settings app.',
    'Scroll down to Notifications and tap 100 Baggers.',
    'Turn on Allow Notifications, then come back and tap “Check again”.',
  ],
  android: [
    'Long-press the 100 Baggers icon and tap App info (or ⓘ).',
    'Tap Notifications and turn them on.',
    'Come back here and tap “Check again”.',
  ],
  desktop: [
    'Click the icon just left of the web address (a lock or sliders).',
    'Set Notifications to Allow.',
    'Reload the page, then tap “Check again”.',
  ],
};

const INSTALL_STEPS = [
  'In Safari, tap the Share button (the square with an arrow).',
  'Choose “Add to Home Screen”, then Add.',
  'Open 100 Baggers from your home screen and come back to Setup.',
];

export function notifyStatus(state: PushState, platform: Platform, signedIn: boolean): NotifyStatus {
  switch (state) {
    case 'on':
      return { label: 'On', tone: 'good', steps: [], text: 'On for this device. Your phone will buzz once a day — nothing else.' };
    case 'off':
      return {
        label: 'Off', tone: 'muted', steps: [],
        text: signedIn
          ? 'Off for this device. Turn it on and you won’t need to remember to open the app.'
          : 'Sign in to get the morning notification on this device.',
      };
    case 'denied':
      return {
        label: 'Blocked', tone: 'bad', steps: DENIED_STEPS[platform],
        text: 'This device is blocking notifications from the app, so the app can’t ask again by itself. You can undo it in a few taps:',
      };
    case 'needs-install':
      return {
        label: 'One step first', tone: 'ok', steps: INSTALL_STEPS,
        text: 'On iPhone, notifications only work once the app is on your home screen:',
      };
    case 'unsupported':
      return {
        label: 'Not available here', tone: 'muted', steps: [],
        text: platform === 'ios'
          ? 'This iPhone can’t show web app notifications. They need iOS 16.4 or newer, with the app added to the home screen from Safari.'
          : 'This browser can’t show notifications. Chrome, Edge, Firefox or Safari can — or check Today each morning instead.',
      };
  }
}

/**
 * What the 9:00 notification says, built by the same `morningNote` the server's 9:00 job uses — so Setup shows
 * your own note: an answer to your question, a tip Claude looked into, a deep dive, or the pick.
 * Mirrors the server's feed: while you've asked Claude to keep researching a stock there's no new pick for you.
 */
export interface MorningPreview {
  title: string;
  body: string;
  kind: MorningKind | 'example';
  /** Set when your choice means no notification this morning: one plain line saying so (the preview is an example). */
  quiet?: string;
}

const EXAMPLE_PICK = { title: 'Today’s pick: ABCD · fit 7.5/10', body: 'One line on what the company does and why it could grow.' };
const EXAMPLE_MINE = { title: 'Claude answered your question on ABCD', body: 'The short answer, in a sentence or two. Tap to read the deep dive.' };
const EXAMPLE_WEEK = { title: 'Your week: your question on ABCD answered', body: 'Also: 2 calls to look back on · 5 new picks (ABCD, EFGH and 3 more).' };

/**
 * Your last 7 days as the app sees them — for the Sunday note's preview. Same sorting as the server (`weekInput`):
 * stocks you're researching (with your question), your tips, the week's picks and look-backs ready now.
 */
export function weekFromApp(o: {
  deepDives?: readonly Pick<Report, 'id' | 'ticker' | 'chapters' | 'question'>[];
  tips?: readonly Pick<TipRequest, 'key' | 'query' | 'answer' | 'answeredAt'>[];
  reports?: readonly { id: string; ticker: string; createdAt: string; yours?: boolean }[];
  lookBacks?: number;
  now?: Date;
  /** Start of the window (default: a week ago) — Today's "Since your last visit" passes your previous visit. */
  since?: Date;
}): WeekInput {
  return weekInput({
    followed: (o.deepDives ?? []).map((r) => ({ reportId: r.id, ticker: r.ticker, chapters: r.chapters, ...(r.question ? { asked: r.question } : {}) })),
    tips: (o.tips ?? []).flatMap((t) => (t.answer
      ? [{ key: t.key, query: t.query, name: t.answer.name, ticker: t.answer.ticker, verdict: t.answer.verdict, answeredAt: t.answeredAt }]
      : [])),
    picks: (o.reports ?? []).filter((r) => r.yours !== false),
    lookBacks: o.lookBacks ?? 0,
    now: o.now,
    since: o.since,
  });
}

export function previewMessage(
  today: { report: MorningInput['pick'] | null; deepDives: Pick<Report, 'id' | 'ticker' | 'chapters' | 'question'>[] } | null,
  tips: Pick<TipRequest, 'key' | 'query' | 'answer' | 'seenAt'>[] = [],
  choice: MorningChoice = 'all',
  weekday: number = WEEKLY_DAY,
  week?: WeekInput,
): MorningPreview {
  const dives: MorningDive[] = (today?.deepDives ?? []).flatMap((r) => {
    const chapter = r.chapters[r.chapters.length - 1];
    return chapter && chapter.day > 1 ? [{ reportId: r.id, ticker: r.ticker, chapter, ...(r.question ? { asked: r.question } : {}) }] : [];
  });
  const unread: MorningTip[] = tips.flatMap((t) => (t.answer && !t.seenAt
    ? [{ key: t.key, query: t.query, name: t.answer.name, ticker: t.answer.ticker, verdict: t.answer.verdict }]
    : []));
  const pick = today?.report && !today.deepDives.length ? today.report : undefined;
  const input: MorningInput = { ...(pick ? { pick } : {}), dives, tips: unread };
  if (choice === 'weekly') {
    const note = week ? weeklyNote(week) : null;
    const shown = note ? { title: note.title, body: note.body, kind: note.kind } : { ...EXAMPLE_WEEK, kind: 'example' as const };
    if (weekday !== WEEKLY_DAY) {
      return {
        ...shown,
        quiet: note
          ? 'Nothing comes today — you chose one note a week. This is what Sunday’s would say right now.'
          : 'Nothing comes today — you chose one note a week. It comes on Sunday at 9:00 when there’s something new.',
      };
    }
    return note ? shown : { ...shown, quiet: 'Nothing new this week, so no note this Sunday.' };
  }
  const note = morningNoteFor(input, choice, weekday);
  if (note) return { title: note.title, body: note.body, kind: note.kind };
  if (choice === 'mine') {
    return {
      ...EXAMPLE_MINE, kind: 'example',
      quiet: pick
        ? `Only today’s pick (${pick.ticker}) is new, so no notification this morning — it’s waiting on Today.`
        : 'Nothing of yours is new this morning, so no notification today.',
    };
  }
  return { ...EXAMPLE_PICK, kind: 'example' };
}

/** Weekday (0 = Sunday) of today's 9:00 note — the day in Israel, like the server. */
export const notifyWeekday = (now: Date) => new Date(`${localDay(NOTIFY_TZ, now)}T12:00:00Z`).getUTCDay();

/** "Once a week" is offered in Setup now that the Sunday summary (`weeklyNote`) exists. */
export const WEEKLY_CHOICE_READY = true;

export const MORNING_CHOICE_OPTIONS: { id: MorningChoice; label: string; hint: string; saved: string }[] = [
  {
    id: 'all', label: 'Everything',
    hint: 'What’s yours first. On other mornings, today’s new pick.',
    saved: 'Saved — your things first, otherwise today’s pick',
  },
  {
    id: 'mine', label: 'Only what’s mine',
    hint: 'Answers to your questions and tips, and new deep dives on stocks you follow. No buzz for a new pick alone.',
    saved: 'Saved — you’ll only hear about what’s yours',
  },
  {
    id: 'weekly', label: 'Once a week',
    hint: 'One note on Sunday at 9:00 that sums up your week: answers, tips, look-backs and new picks.',
    saved: 'Saved — one note on Sundays with your week',
  },
];

export const morningChoiceOptions = (ready = WEEKLY_CHOICE_READY) =>
  MORNING_CHOICE_OPTIONS.filter((o) => ready || o.id !== 'weekly');
