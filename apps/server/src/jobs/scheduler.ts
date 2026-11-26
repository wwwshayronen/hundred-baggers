import { Cron } from 'croner';
import type { Firestore } from 'firebase-admin/firestore';
import type { Report } from '@hb/shared';
import { config } from '../config.ts';
import { paths } from '../firebase.ts';
import { sendPush } from '../push/pushService.ts';

export const todayIn = (tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());

/** Builds the 9:00 message from today's drop. Null when nothing new arrived today. */
export async function todaysMessage(db: Firestore) {
  const daily = (await db.doc(paths.daily(todayIn(config.timezone))).get()).data() as
    | { pickId: string | null; deepDiveIds: string[] }
    | undefined;
  if (!daily) return null;
  const pick = daily.pickId ? ((await db.doc(paths.report(daily.pickId)).get()).data() as Report | undefined) : undefined;
  const dives = daily.deepDiveIds.length;
  if (pick) {
    return {
      title: `Today’s pick: ${pick.ticker} · fit ${pick.fitScore}/10`,
      body: dives ? `${pick.oneLiner} (+${dives} deep dive${dives > 1 ? 's' : ''})` : pick.oneLiner,
    };
  }
  return dives ? { title: 'New deep dive ready', body: `${dives} stock${dives > 1 ? 's' : ''} you’re researching got a new chapter.` } : null;
}

export function startScheduler(db: Firestore) {
  const [h, m] = config.notifyAt.split(':').map(Number) as [number, number];
  new Cron(`${m} ${h} * * *`, { timezone: config.timezone, protect: true }, async () => {
    try {
      const msg = await todaysMessage(db);
      if (!msg) return console.warn('[notify] no research for today — nothing sent');
      const sent = await sendPush(db, { ...msg, url: '/#/today', tag: 'daily-report' });
      console.log(`[notify] sent to ${sent} device(s)`);
    } catch (e) {
      console.error('[notify]', e);
    }
  });
  console.log(`[scheduler] push at ${config.notifyAt} ${config.timezone}`);
}
