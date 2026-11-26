import webpush, { type PushSubscription } from 'web-push';
import { config } from '../config.ts';
import type { Store } from '../store/Store.ts';

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export class PushService {
  readonly enabled: boolean;

  constructor(private store: Store) {
    this.enabled = Boolean(config.push.publicKey && config.push.privateKey);
    if (this.enabled) webpush.setVapidDetails(config.push.subject, config.push.publicKey, config.push.privateKey);
    else console.warn('[push] VAPID keys missing — notifications disabled');
  }

  subscribe(sub: PushSubscription) {
    return this.store.update((db) => {
      db.subscriptions = db.subscriptions.filter((s) => s.endpoint !== sub.endpoint);
      db.subscriptions.push(sub);
    });
  }

  unsubscribe(endpoint: string) {
    return this.store.update((db) => {
      db.subscriptions = db.subscriptions.filter((s) => s.endpoint !== endpoint);
    });
  }

  /** Sends to every device; drops subscriptions the browser has revoked. */
  async broadcast(msg: PushMessage): Promise<number> {
    if (!this.enabled) return 0;
    const { subscriptions } = await this.store.read();
    const dead: string[] = [];
    let sent = 0;
    await Promise.all(
      subscriptions.map(async (s) => {
        try {
          await webpush.sendNotification(s, JSON.stringify(msg), { TTL: 6 * 3600, urgency: 'normal' });
          sent++;
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) dead.push(s.endpoint);
          else console.warn('[push] send failed', code);
        }
      }),
    );
    if (dead.length) await this.store.update((db) => {
      db.subscriptions = db.subscriptions.filter((s) => !dead.includes(s.endpoint));
    });
    return sent;
  }
}
