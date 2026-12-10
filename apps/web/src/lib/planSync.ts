import type { Api } from '../api/types.ts';
import { newerPlan, readPlan, samePlan, type MoneyPlan } from './moneyPlan.ts';
import { storage } from './storage.ts';

/** Which account this device's money plan was last synced with. */
const OWNER_KEY = 'hb.plan.owner';

/** Where the plan lives on this device (the real one, never the demo's). */
export interface PlanStore {
  read(): MoneyPlan | null;
  write(plan: MoneyPlan): void;
  clear(): void;
  onChange(l: () => void): () => void;
}

/**
 * Keep "Your money plan" in the signed-in account (`users/{uid}/plan/current`) so it follows the person across
 * devices. This device stays the source for reading (instant, works offline); the account is read at sign-in and
 * before every save, and whichever copy was touched last wins — a plan is one decision, never mixed field by field.
 *
 * - A plan made before signing in joins the first account that signs in.
 * - If a *different* account signs in on this device, its own plan replaces this one (or none, if it has none),
 *   so one person's money never shows in someone else's app.
 * - A failed save keeps the device copy and is retried on the next change or sign-in.
 */
export function startPlanSync(api: Pick<Api, 'moneyPlan' | 'saveMoneyPlan'>, uid: string, store: PlanStore): () => void {
  let alive = true;
  let ready = false;
  let busy = false;
  let again = false;

  const sync = async () => {
    if (!alive || !ready) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const remote = readPlan(await api.moneyPlan());
      if (!alive) return;
      const local = store.read();
      const merged = newerPlan(remote, local);
      if (merged && !samePlan(merged, remote)) await api.saveMoneyPlan(merged);
      if (alive && merged && !samePlan(merged, store.read())) store.write(merged);
    } catch {
      /* offline or signed out — keep the device copy; try again on the next change */
    } finally {
      busy = false;
    }
    if (again && alive) { again = false; void sync(); }
  };

  void (async () => {
    const owner = storage.get<unknown>(OWNER_KEY, null);
    if (owner !== null && owner !== uid) {
      // Someone else's plan on this device: start from this account's own.
      let fromAccount: MoneyPlan | null;
      try { fromAccount = readPlan(await api.moneyPlan()); } catch { return; }
      if (!alive) return;
      if (fromAccount) store.write(fromAccount); else store.clear();
    }
    if (!alive) return;
    storage.set(OWNER_KEY, uid);
    ready = true;
    await sync();
  })();

  const off = store.onChange(() => void sync());
  return () => { alive = false; off(); };
}
