import { Hono } from 'hono';
import { z } from 'zod';
import type { TodayPayload } from '@hb/shared';
import { applyDecision } from '../../portfolio/decisions.ts';
import type { Deps } from '../app.ts';

const DecisionBody = z.discriminatedUnion('action', [
  z.object({ action: z.literal('add'), replaceSlot: z.number().int().min(1).max(10).optional(), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('keep-researching') }),
  z.object({ action: z.literal('watchlist') }),
  z.object({ action: z.literal('pass') }),
]);

export function reportRoutes({ store, research }: Deps) {
  const r = new Hono();

  r.get('/today', async (c) => {
    const db = await store.read();
    const report = db.reports.find((x) => x.id === db.todayReportId) ?? null;
    const payload: TodayPayload = {
      report,
      focus: db.focus ? { ...db.focus, day: (db.reports.find((x) => x.id === db.focus!.reportId)?.chapters.length ?? 0) + 1 } : null,
      portfolioCount: db.holdings.length,
    };
    return c.json(payload);
  });

  r.get('/reports', async (c) => {
    const { reports } = await store.read();
    // Lightweight list for History.
    return c.json(reports.map(({ id, createdAt, ticker, name, oneLiner, fitScore, status, chapters }) =>
      ({ id, createdAt, ticker, name, oneLiner, fitScore, status, days: chapters.length })));
  });

  r.get('/reports/:id', async (c) => {
    const { reports } = await store.read();
    const report = reports.find((x) => x.id === c.req.param('id'));
    return report ? c.json(report) : c.json({ error: 'Not found' }, 404);
  });

  r.post('/reports/:id/decision', async (c) => {
    const body = DecisionBody.parse(await c.req.json());
    await store.update((db) => applyDecision(db, c.req.param('id'), body));
    return c.json({ ok: true });
  });

  /** Manual "research now" (also handy for the first run after deploy). */
  r.post('/research/run', async (c) => {
    const result = await research.runDaily(true);
    return c.json(result);
  });

  return r;
}
