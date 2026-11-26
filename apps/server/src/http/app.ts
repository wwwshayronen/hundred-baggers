import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import { config } from '../config.ts';
import type { PushService } from '../push/pushService.ts';
import type { ResearchService } from '../research/researchService.ts';
import type { Scheduler } from '../jobs/scheduler.ts';
import type { Store } from '../store/Store.ts';
import { reportRoutes } from './routes/reports.ts';
import { portfolioRoutes } from './routes/portfolio.ts';
import { settingsRoutes } from './routes/settings.ts';
import { pushRoutes } from './routes/push.ts';

export interface Deps {
  store: Store;
  research: ResearchService;
  push: PushService;
  scheduler: Scheduler;
}

export function createApp(deps: Deps) {
  const app = new Hono();

  app.get('/health', (c) => c.json({ ok: true }));

  const api = new Hono();
  api.use('*', async (c, next) => {
    if (config.appToken && c.req.header('authorization') !== `Bearer ${config.appToken}`) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    await next();
  });
  api.route('/', reportRoutes(deps));
  api.route('/portfolio', portfolioRoutes(deps));
  api.route('/settings', settingsRoutes(deps));
  api.route('/push', pushRoutes(deps));
  api.onError((err, c) => {
    console.error('[api]', err);
    return c.json({ error: err.message }, 400);
  });
  app.route('/api', api);

  // The built PWA is served from the same origin (needed for push + service worker).
  app.use('/*', serveStatic({ root: config.webDist }));
  app.get('*', serveStatic({ root: config.webDist, path: 'index.html' }));
  return app;
}
