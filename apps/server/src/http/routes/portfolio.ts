import { Hono } from 'hono';
import type { Deps } from '../app.ts';

export function portfolioRoutes({ store }: Deps) {
  const r = new Hono();

  r.get('/', async (c) => {
    const db = await store.read();
    return c.json(
      db.holdings.map((h) => {
        const rep = db.reports.find((x) => x.id === h.reportId);
        return { ...h, fitScore: rep?.fitScore ?? null, oneLiner: rep?.oneLiner ?? '' };
      }),
    );
  });

  r.delete('/:slot', async (c) => {
    const slot = Number(c.req.param('slot'));
    await store.update((db) => {
      const h = db.holdings.find((x) => x.slot === slot);
      db.holdings = db.holdings.filter((x) => x.slot !== slot);
      const rep = h && db.reports.find((x) => x.id === h.reportId);
      if (rep) rep.status = 'watchlist';
    });
    return c.json({ ok: true });
  });

  return r;
}
