import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import { config } from '../config.ts';
import { firebase, paths } from '../firebase.ts';
import { pushEnabled, sendPush } from '../push/pushService.ts';
import { researchQueue } from '../research/audience.ts';

export function createApp() {
  const app = new Hono();

  app.get('/health', (c) => c.json({ ok: true, firebase: Boolean(firebase()), push: pushEnabled }));

  /** Public: Firebase web config + push key, read by the PWA at startup. */
  app.get('/api/public/config', (c) =>
    c.json({
      firebase: config.webConfig ? { ...config.webConfig, authDomain: new URL(c.req.url).host } : null,
      vapidPublicKey: config.push.publicKey || null,
    }),
  );

  /**
   * Public, read by the daily Claude research run: one job per group of users with the same
   * filters (settings + tickers to skip), the reports users asked to keep researching, and the tips
   * ("Heard about a stock?") people asked Claude to look into.
   * Contains no user ids, names or emails.
   */
  app.get('/api/public/queue', async (c) => {
    const fb = firebase();
    if (!fb) return c.json({ groups: [], deepDives: [], tips: [], note: 'Firebase not configured yet' });
    return c.json(await researchQueue(fb.db));
  });

  /** Signed-in user sends themselves a test notification. */
  app.post('/api/push/test', async (c) => {
    const fb = firebase();
    const token = c.req.header('authorization')?.replace(/^Bearer /, '');
    if (!fb || !token) return c.json({ error: 'Not signed in' }, 401);
    try {
      const { uid } = await fb.auth.verifyIdToken(token);
      const sent = await sendPush(fb.db, { title: '100 Baggers Daily', body: 'Notifications work. See you at 9:00.', url: '/#/today' }, uid);
      return c.json({ sent });
    } catch {
      return c.json({ error: 'Invalid sign-in' }, 401);
    }
  });

  /**
   * Firebase Auth helper proxied through this domain, so Google sign-in works inside
   * the installed PWA (no third-party storage). See firebase.google.com/docs/auth/web/redirect-best-practices
   */
  app.all('/__/auth/*', async (c) => {
    const projectId = config.webConfig?.projectId;
    if (!projectId) return c.text('Firebase not configured', 503);
    const url = new URL(c.req.url);
    const upstream = await fetch(`https://${projectId}.firebaseapp.com${url.pathname}${url.search}`, {
      method: c.req.method,
      headers: { 'content-type': c.req.header('content-type') ?? '' },
      body: ['GET', 'HEAD'].includes(c.req.method) ? undefined : await c.req.arrayBuffer(),
    });
    const headers = new Headers(upstream.headers);
    headers.delete('content-encoding');
    headers.delete('content-length');
    return new Response(upstream.body, { status: upstream.status, headers });
  });
  app.all('/__/firebase/*', async (c) => {
    const projectId = config.webConfig?.projectId;
    if (!projectId) return c.text('Firebase not configured', 503);
    const url = new URL(c.req.url);
    const upstream = await fetch(`https://${projectId}.firebaseapp.com${url.pathname}${url.search}`);
    return new Response(upstream.body, { status: upstream.status, headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' } });
  });

  app.use('/*', serveStatic({ root: config.webDist }));
  app.get('*', serveStatic({ root: config.webDist, path: 'index.html' }));
  return app;
}
