import { useSyncExternalStore } from 'react';
import { useDemo } from '../../api/index.ts';
import { markChecked, readPlan, type MoneyPlan } from '../../lib/moneyPlan.ts';
import type { PlanStore } from '../../lib/planSync.ts';
import { storage } from '../../lib/storage.ts';

/**
 * Your money plan lives on this device and, when signed in, in your account (see lib/planSync.ts).
 * The demo keeps its own, so trying the demo never touches yours.
 */
const key = (demo: boolean) => (demo ? 'hb.plan.demo' : 'hb.plan');
/** "Not now" on Today's "make your money plan" card — once, for good. */
const nudgeKey = (demo: boolean) => (demo ? 'hb.plan.nudgeOff.demo' : 'hb.plan.nudgeOff');
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const emit = () => listeners.forEach((l) => l());
const cache = new Map<string, { raw: string | null; plan: MoneyPlan | null }>();

function read(demo: boolean): MoneyPlan | null {
  const k = key(demo);
  let raw: string | null = null;
  try { raw = localStorage.getItem(k); } catch { /* storage off */ }
  const hit = cache.get(k);
  if (hit && hit.raw === raw) return hit.plan;
  let plan: MoneyPlan | null = null;
  try { plan = raw ? readPlan(JSON.parse(raw)) : null; } catch { plan = null; }
  cache.set(k, { raw, plan });
  return plan;
}

export function saveMoneyPlan(plan: MoneyPlan | null, demo: boolean) {
  if (plan) storage.set(key(demo), plan);
  else { try { localStorage.removeItem(key(demo)); } catch { /* storage off */ } }
  emit();
}

/** "Still working on it" on the 30-day check-in: same answers, ask again in a month. */
export function keepPlanAsIs(plan: MoneyPlan, demo: boolean) {
  saveMoneyPlan(markChecked(plan), demo);
}

export function useMoneyPlan(): MoneyPlan | null {
  const demo = useDemo();
  return useSyncExternalStore(subscribe, () => read(demo));
}

export function dismissPlanNudge(demo: boolean) {
  storage.set(nudgeKey(demo), true);
  emit();
}

export function usePlanNudgeDismissed(): boolean {
  const demo = useDemo();
  return useSyncExternalStore(subscribe, () => storage.get<unknown>(nudgeKey(demo), false) === true);
}

/** The signed-in person's real plan, for syncing with their account. */
export const devicePlanStore: PlanStore = {
  read: () => read(false),
  write: (p) => saveMoneyPlan(p, false),
  clear: () => saveMoneyPlan(null, false),
  onChange: subscribe,
};
