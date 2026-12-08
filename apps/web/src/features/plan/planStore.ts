import { useSyncExternalStore } from 'react';
import { useDemo } from '../../api/index.ts';
import { readPlan, type MoneyPlan } from '../../lib/moneyPlan.ts';
import { storage } from '../../lib/storage.ts';

/** Your money plan lives on this device (the demo keeps its own, so trying the demo never touches yours). */
const key = (demo: boolean) => (demo ? 'hb.plan.demo' : 'hb.plan');
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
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
  listeners.forEach((l) => l());
}

export function useMoneyPlan(): MoneyPlan | null {
  const demo = useDemo();
  return useSyncExternalStore(subscribe, () => read(demo));
}
