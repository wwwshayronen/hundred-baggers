import { Hono } from 'hono';
import { z } from 'zod';
import type { Deps } from '../app.ts';

const SettingsBody = z.object({
  maxMarketCapUsd: z.number().positive(),
  minRoicPct: z.number().min(0).max(100),
  minInsiderPct: z.number().min(0).max(100),
  markets: z.array(z.string()).max(10),
  avoidSectors: z.array(z.string()).max(20),
  noRepeatMonths: z.number().int().min(0).max(60),
  notifyAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezone: z.string().refine((tz) => {
    try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
  }, 'Unknown timezone'),
}).partial();

export function settingsRoutes({ store, scheduler }: Deps) {
  const r = new Hono();

  r.get('/', async (c) => c.json((await store.read()).settings));

  r.put('/', async (c) => {
    const patch = SettingsBody.parse(await c.req.json());
    const settings = await store.update((db) => (db.settings = { ...db.settings, ...patch }));
    if (patch.notifyAt || patch.timezone) await scheduler.start();
    return c.json(settings);
  });

  return r;
}
