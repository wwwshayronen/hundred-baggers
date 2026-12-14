import { Cron } from 'croner';
import type { Firestore } from 'firebase-admin/firestore';
import { isDigQuestion, morningChoiceOf, morningNoteFor, sendsOn, weekdayOf, type MorningChoice, type MorningDive, type MorningInput, type MorningTip, type Report, type TipAnswer } from '@hb/shared';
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

/**
 * Builds one user's 9:00 message, about them first (see `morningNote`), as their choice allows (`morningNoteFor`).
 * Null when nothing is new for them today, or their choice means no note today.
 */
export async function messageFor(db: Firestore, uid: string, date: string, choice: MorningChoice = 'all') {
  const weekday = weekdayOf(date);
  if (!sendsOn(choice, weekday)) return null;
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
