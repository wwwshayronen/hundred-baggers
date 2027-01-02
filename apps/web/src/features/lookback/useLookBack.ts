import { useMemo, useSyncExternalStore } from 'react';
import { api, useDemo, useResource } from '../../api/index.ts';
import { cleanLookBack, dueCalls, nextDue, pastCalls, type LookBackLog, type PastCall } from '../../lib/lookBack.ts';
import { storage } from '../../lib/storage.ts';

export interface LookBackState {
  log: LookBackLog;
  calls: PastCall[];
  /** Every call ready now. */
  due: PastCall[];
  /** The next round (what the look-back screen would open with). */
  round: PastCall[];
  next: ReturnType<typeof nextDue>;
}

/**
 * Your calls and look-backs, for the places that point at the look-back (Today, My 10, History, the report).
 * Null while loading or when your reports or your 10 can't load; a look-back log that can't load counts as empty.
 */
export function useLookBack(): LookBackState | null {
  const { data: reports } = useResource('reports', api.reports);
  const { data: holdings } = useResource('portfolio', api.portfolio);
  const { data: raw, error } = useResource('lookback', api.lookBack);
  return useMemo(() => {
    if (!reports || !holdings || (raw === undefined && !error)) return null;
    const log = cleanLookBack(raw ?? null);
    const calls = pastCalls(reports, holdings);
    const { all, round } = dueCalls(calls, log);
    return { log, calls, due: all, round, next: nextDue(calls, log) };
  }, [reports, holdings, raw, error]);
}

/** "Not now" on Today's look-back card — kept on this device (the demo keeps its own). */
const snoozeKey = (demo: boolean) => (demo ? 'hb.lookback.snooze.demo' : 'hb.lookback.snooze');
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

export function snoozeLookBack(demo: boolean, now = new Date()) {
  storage.set(snoozeKey(demo), now.toISOString());
  listeners.forEach((l) => l());
}

export function useLookBackSnooze(): string | null {
  const demo = useDemo();
  return useSyncExternalStore(subscribe, () => {
    const v = storage.get<unknown>(snoozeKey(demo), null);
    return typeof v === 'string' ? v : null;
  });
}
