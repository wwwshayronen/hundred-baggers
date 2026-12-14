import { Cron } from 'croner';
import type { Firestore } from 'firebase-admin/firestore';
import {
  WEEK_DAYS, isDigQuestion, isLookBackDue, morningChoiceOf, morningNoteFor, sendsOn, weekInput, weekdayOf,
  type CallRef, type FollowedStock, type MorningChoice, type MorningDive, type MorningInput, type MorningTip, type Report,
  type ReviewRef, type TipAnswer, type WeekInput, type WeekTip,
} from '@hb/shared';
import { config } from '../config.ts';
import { paths } from '../firebase.ts';
import { sendPush } from '../push/pushService.ts';

export const todayIn = (tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());

/** Tip answers count for the morning note when they arrived in the last day and haven't been opened yet. */
const TIP_WINDOW_MS = 24 * 3600 * 1000;

const isoOf = (v: unknown): string | undefined => {
  if (typeof v === 'string') return v;
  return (v as { toDate?: () => Date } | undefined)?.toDate?.().toISOString();
};

/** Everything that's new for one user this morning, read from their feed, their questions and their tips. */
export async function morningInput(db: Firestore, uid: string, date: string, now = new Date()): Promise<MorningInput> {
  const [daySnap, tipSnap] = await Promise.all([
    db.doc(`users/${uid}/daily/${date}`).get(),
    db.collection(`users/${uid}/${paths.tips}`).get().catch(() => undefined),
  ]);
  const day = daySnap.data() as { pickId: string | null; deepDiveIds: string[] } | undefined;
  const get = async (id: string) => (await db.doc(paths.report(id)).get()).data() as Report | undefined;

  const pick = day?.pickId ? await get(day.pickId) : undefined;
  const dives: MorningDive[] = [];
  for (const id of day?.deepDiveIds ?? []) {
    const [report, decision] = await Promise.all([get(id), db.doc(`users/${uid}/decisions/${id}`).get().catch(() => undefined)]);
    const chapter = report?.chapters[report.chapters.length - 1];
    if (!report || !chapter) continue;
    const q = decision?.get('question');
    dives.push({ reportId: id, ticker: report.ticker, chapter, ...(isDigQuestion(q) ? { asked: q } : {}) });
  }

  const tips: MorningTip[] = [];
  for (const d of tipSnap?.docs ?? []) {
    const answer = d.get('answer') as TipAnswer | undefined;
    const at = isoOf(d.get('answeredAt'));
    if (!answer?.verdict || d.get('seenAt') || !at || now.getTime() - Date.parse(at) > TIP_WINDOW_MS) continue;
    tips.push({ key: d.id, query: (d.get('query') as string | undefined) ?? d.id, name: answer.name, ticker: answer.ticker, verdict: answer.verdict });
  }

  return { ...(pick ? { pick } : {}), dives, tips };
}

/** `YYYY-MM-DD` n days before `date`. */
const daysBefore = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

/** How many of this user's calls are ready for a look-back — same rule as the app (`isLookBackDue`). */
async function lookBacksDue(db: Firestore, uid: string, now: Date): Promise<number> {
  const [holdSnap, decSnap, logSnap] = await Promise.all([
    db.collection(`users/${uid}/holdings`).get(),
    db.collection(`users/${uid}/decisions`).get(),
    db.doc(`users/${uid}/learn/lookback`).get(),
  ]);
  const calls: CallRef[] = [];
  const held = new Set<string>();
  for (const h of holdSnap.docs) {
    const id = h.get('reportId') as string | undefined;
    const at = isoOf(h.get('addedAt'));
    if (!id) continue;
    held.add(id);
    if (at) calls.push({ id, kind: 'added', at });
  }
  for (const d of decSnap.docs) {
    const status = d.get('status');
    if (held.has(d.id) || (status !== 'watchlist' && status !== 'passed')) continue;
    const soldAt = status === 'watchlist' ? isoOf(d.get('sold.at')) : undefined;
    const at = soldAt ?? isoOf(d.get('at'));
    if (at) calls.push({ id: d.id, kind: soldAt ? 'sold' : status, at });
  }
  const reviews = ((logSnap.get('log') as { reviews?: Record<string, ReviewRef> } | undefined)?.reviews) ?? {};
  return calls.filter((c) => isLookBackDue(c, reviews[c.id], now)).length;
}

/** The last 7 days for one user — answers, tips, look-backs due, dives and picks — for the Sunday note. */
export async function weekInputFor(db: Firestore, uid: string, date: string, now = new Date()): Promise<WeekInput> {
  const dates = Array.from({ length: WEEK_DAYS }, (_, i) => daysBefore(date, i));
  const [daySnaps, tipSnap, lookBacks] = await Promise.all([
    Promise.all(dates.map((d) => db.doc(`users/${uid}/daily/${d}`).get())),
    db.collection(`users/${uid}/${paths.tips}`).get().catch(() => undefined),
    lookBacksDue(db, uid, now).catch((e) => (console.error('[notify] look-backs', uid, e), 0)),
  ]);
  const reports = new Map<string, Promise<Report | undefined>>();
  const get = (id: string) => {
    if (!reports.has(id)) reports.set(id, db.doc(paths.report(id)).get().then((s) => s.data() as Report | undefined));
    return reports.get(id)!;
  };
  const pickIds = new Set<string>();
  const diveIds = new Set<string>();
  for (const s of daySnaps) {
    const day = s.data() as { pickId?: string | null; deepDiveIds?: string[] } | undefined;
    if (day?.pickId) pickIds.add(day.pickId);
    for (const id of day?.deepDiveIds ?? []) diveIds.add(id);
  }
  const picks = (await Promise.all([...pickIds].map(get))).flatMap((r) => (r ? [{ id: r.id, ticker: r.ticker, createdAt: r.createdAt }] : []));
  const followed: FollowedStock[] = [];
  for (const id of diveIds) {
    const [report, decision] = await Promise.all([get(id), db.doc(`users/${uid}/decisions/${id}`).get().catch(() => undefined)]);
    if (!report) continue;
    const q = decision?.get('question');
    followed.push({ reportId: id, ticker: report.ticker, chapters: report.chapters, ...(isDigQuestion(q) ? { asked: q } : {}) });
  }
  const tips: WeekTip[] = [];
  for (const d of tipSnap?.docs ?? []) {
    const answer = d.get('answer') as TipAnswer | undefined;
    const answeredAt = isoOf(d.get('answeredAt'));
    if (!answer?.verdict || !answeredAt) continue;
    tips.push({ key: d.id, query: (d.get('query') as string | undefined) ?? d.id, name: answer.name, ticker: answer.ticker, verdict: answer.verdict, answeredAt });
  }
  return weekInput({ followed, tips, picks, lookBacks, now });
}

/**
 * Builds one user's 9:00 message, about them first (see `morningNote`), as their choice allows (`morningNoteFor`).
 * People who chose one note a week get the week's summary on Sunday (`weeklyNote`).
 * Null when nothing is new for them today, or their choice means no note today.
 */
export async function messageFor(db: Firestore, uid: string, date: string, choice: MorningChoice = 'all') {
  const weekday = weekdayOf(date);
  if (!sendsOn(choice, weekday)) return null;
  if (choice === 'weekly') return morningNoteFor({}, choice, weekday, await weekInputFor(db, uid, date));
  return morningNoteFor(await morningInput(db, uid, date), choice, weekday);
}

export async function notifyAll(db: Firestore) {
  const date = todayIn(config.timezone);
  const users = await db.collection('users').get();
  let sent = 0;
  for (const u of users.docs) {
    const note = await messageFor(db, u.id, date, morningChoiceOf(u.get('morning'))).catch((e) => (console.error('[notify]', u.id, e), null));
    if (note) sent += await sendPush(db, { title: note.title, body: note.body, url: note.url, tag: note.tag }, u.id);
  }
  console.log(`[notify] ${date}: sent to ${sent} device(s)`);
}

export function startScheduler(db: Firestore) {
  const [h, m] = config.notifyAt.split(':').map(Number) as [number, number];
  new Cron(`${m} ${h} * * *`, { timezone: config.timezone, protect: true }, () => notifyAll(db).catch((e) => console.error('[notify]', e)));
  console.log(`[scheduler] push at ${config.notifyAt} ${config.timezone}`);
}
