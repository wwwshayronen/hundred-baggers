import { Hono } from 'hono';
import { z } from 'zod';
import { config } from '../../config.ts';
import type { Deps } from '../app.ts';

const Subscription = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string(), auth: z.string() }),
});

export function pushRoutes({ push, scheduler }: Deps) {
  const r = new Hono();

  r.get('/public-key', (c) => c.json({ key: config.push.publicKey, enabled: push.enabled }));

  r.post('/subscribe', async (c) => {
    await push.subscribe(Subscription.parse(await c.req.json()));
    return c.json({ ok: true });
  });

  r.post('/unsubscribe', async (c) => {
    const { endpoint } = z.object({ endpoint: z.string() }).parse(await c.req.json());
    await push.unsubscribe(endpoint);
    return c.json({ ok: true });
  });

  r.post('/test', async (c) => {
    const sent = await push.broadcast({ title: '100 Baggers Daily', body: 'Notifications work. See you at 9:00.', url: '/#/today' });
    return c.json({ sent });
  });

  /** Re-sends today's notification right now. */
  r.post('/today', async (c) => {
    await scheduler.notify();
    return c.json({ ok: true });
  });

  return r;
}
