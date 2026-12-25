import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

const YEAR = 'public, max-age=31536000, immutable';

/**
 * The built web app. Text files go out compressed (the build writes .br/.gz next to them) — uncompressed, the app
 * is a 1.5 MB download before anything shows.
 * Caching: files whose name changes with their content are kept for good; everything else is checked on every open,
 * so a release reaches people right away.
 */
export function staticFiles(webDist: string) {
  const app = new Hono();

  app.use('*', async (c, next) => {
    await next();
    if (c.res.headers.has('cache-control')) return;
    const forever = c.res.ok && /^\/(assets|fonts)\//.test(c.req.path);
    c.res.headers.set('cache-control', forever ? YEAR : 'no-cache');
  });

  app.use('*', serveStatic({ root: webDist, precompressed: true }));
  // A file from an older release: say so. Answering with the page would hand the browser HTML where it asked for a script.
  const gone = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store', 'content-type': 'text/plain' } });
  app.all('/assets/*', gone);
  app.all('/fonts/*', gone);
  app.get('*', serveStatic({ root: webDist, path: 'index.html', precompressed: true }));
  return app;
}
