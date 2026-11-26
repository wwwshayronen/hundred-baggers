import { Cron } from 'croner';
import type { Firestore } from 'firebase-admin/firestore';
import type { Report } from '@hb/shared';
import { config } from '../config.ts';
import { paths } from '../firebase.ts';
import { sendPush } from '../push/pushService.ts';

export const todayIn = (tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());

/** Builds one user's 9:00 message from their own feed. Null when nothing new for them today. */
export async function messageFor(db: Firestore, uid: string, date: string) {
  const day = (await db.doc(`users/${uid}/daily/${date}`).get()).data() as { pickId: string | null; deepDiveIds: string[] } | undefined;
  if (!day) return null;
  const get = async (id: string) => (await db.doc(paths.report(id)).get()).data() as Report | undefined;
  if (day.pickId) {
    const pick = await get(day.pickId);
    if (pick) return { title: `Today’s pick: ${pick.ticker} · fit ${pick.fitScore}/10`, body: pick.oneLiner };
  }
  const first = day.deepDiveIds[0] ? await get(day.deepDiveIds[0]) : undefined;
  if (!first) return null;
  const ch = first.chapters[first.chapters.length - 1]!;
  const more = day.deepDiveIds.length - 1;
  return { title: `Deep dive day ${ch.day}: ${first.ticker}`, body: more > 0 ? `${ch.title} (+${more} more)` : ch.title };
}

export async function notifyAll(db: Firestore) {
  const date = todayIn(config.timezone);
  const users = await db.collection('users').get();
  let sent = 0;
  for (const u of users.docs) {
    const msg = await messageFor(db, u.id, date);
    if (msg) sent += await sendPush(db, { ...msg, url: '/#/today', tag: 'daily-report' }, u.id);
  }
  console.log(`[notify] ${date}: sent to ${sent} device(s)`);
}

export function startScheduler(db: Firestore) {
  const [h, m] = config.notifyAt.split(':').map(Number) as [number, number];
  new Cron(`${m} ${h} * * *`, { timezone: config.timezone, protect: true }, () => notifyAll(db).catch((e) => console.error('[notify]', e)));
  console.log(`[scheduler] push at ${config.notifyAt} ${config.timezone}`);
}
