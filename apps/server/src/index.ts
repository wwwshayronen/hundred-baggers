import { serve } from '@hono/node-server';
import { config } from './config.ts';
import { firebase } from './firebase.ts';
import { createApp } from './http/app.ts';
import { ingestResearch } from './research/ingest.ts';
import { startScheduler } from './jobs/scheduler.ts';

serve({ fetch: createApp().fetch, port: config.port }, (info) => console.log(`[http] listening on :${info.port}`));

const fb = firebase();
if (!fb) {
  console.warn('[firebase] FIREBASE_SERVICE_ACCOUNT not set — serving the app only (no ingest, no 9:00 push)');
} else {
  // Each research push redeploys this service, so loading new drops on boot is enough.
  ingestResearch(fb.db).catch((e) => console.error('[ingest]', e));
  startScheduler(fb.db);
}
