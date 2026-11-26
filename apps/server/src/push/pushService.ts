import webpush from 'web-push';
import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { config } from '../config.ts';
import { paths } from '../firebase.ts';

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

interface StoredSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export const pushEnabled = Boolean(config.push.publicKey && config.push.privateKey);
if (pushEnabled) webpush.setVapidDetails(config.push.subject, config.push.publicKey, config.push.privateKey);
else console.warn('[push] VAPID keys missing — notifications disabled');

/** Sends to every device of every user (or one user's devices); removes revoked subscriptions. */
export async function sendPush(db: Firestore, msg: PushMessage, uid?: string): Promise<number> {
  if (!pushEnabled) return 0;
  const snap = uid
    ? await db.collection(`users/${uid}/${paths.pushSubs}`).get()
    : await db.collectionGroup(paths.pushSubs).get();

  let sent = 0;
  await Promise.all(
    snap.docs.map(async (doc: QueryDocumentSnapshot) => {
      const s = doc.data() as StoredSub;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(msg), { TTL: 6 * 3600 });
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await doc.ref.delete();
        else console.warn('[push] send failed', code);
      }
    }),
  );
  return sent;
}
