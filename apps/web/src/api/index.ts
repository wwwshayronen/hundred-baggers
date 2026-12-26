import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { OFFLINE_SAVE, OfflineError } from '../lib/loadError.ts';
import { isOnline } from '../lib/online.ts';
import { storage } from '../lib/storage.ts';
import { firestoreApi } from './firestoreApi.ts';
import type { Api } from './types.ts';

/** Demo mode: fictional data, no sign-in. Otherwise everything comes from Firestore. */
let demo = storage.get('hb.demo', false) || import.meta.env.VITE_DEMO === 'true';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

export function setDemo(on: boolean) {
  demo = on;
  storage.set('hb.demo', on);
  cache.clear();
  resets.forEach((r) => r());
  emit();
}

export const useDemo = () => useSyncExternalStore(subscribe, () => demo);

/**
 * Things you save by tapping a button. Without a connection the database would keep the button spinning forever,
 * so these say right away that nothing was saved. (Background syncs keep their own device copy and aren't listed.)
 */
const YOUR_SAVES = new Set<keyof Api>([
  'decide', 'removeHolding', 'recordKept', 'updateHoldingNote', 'saveStoryCheck', 'saveSettings', 'saveMorningChoice',
  'askTip', 'saveTalk', 'removeTalk', 'saveLookBack',
]);

/** Demo only, for tools/smoke.mjs: names listed in sessionStorage `hb.demo.fail` ("today,portfolio") can't load; in `hb.demo.slow` they take 1.5 s. */
function demoLists(list: 'fail' | 'slow', key: string): boolean {
  try { return (sessionStorage.getItem(`hb.demo.${list}`) ?? '').split(',').includes(key); } catch { return false; }
}
const slowly = () => new Promise((r) => setTimeout(r, 1500));

/** The fictional companies are a file of their own: most people never open the demo. */
const source = async (): Promise<Api> => (demo ? (await import('./demoApi.ts')).demoApi : firestoreApi);

export const api: Api = new Proxy({} as Api, {
  get(_, key: keyof Api) {
    return (...args: unknown[]) => YOUR_SAVES.has(key) && !isOnline() ? Promise.reject(new OfflineError(OFFLINE_SAVE))
      : demo && demoLists('fail', key) ? Promise.reject(new Error('demo: made to fail'))
      : (demo && demoLists('slow', key) ? slowly().then(source) : source()).then((s) => (s[key] as (...a: unknown[]) => unknown)(...args));
  },
});

/* ---------- tiny data-fetching hook with a shared cache ---------- */

const cache = new Map<string, unknown>();

export function invalidate(...keys: string[]) {
  keys.forEach((k) => cache.delete(k));
  emit();
}

const resets = new Set<() => void>();
/** For screens that remember where you were: forget it when the account changes. */
export const onAccountChange = (forget: () => void) => void resets.add(forget);

/** Call after sign-in/out so nothing from another account lingers. */
export function resetCache() {
  cache.clear();
  resets.forEach((r) => r());
  emit();
}

/**
 * What's already loaded under this key, else load it. For a side fact (which stocks are being researched) on a
 * screen that shouldn't read the account again just to know it.
 */
export const cachedOr = <T>(key: string, load: () => Promise<T>) => () => (cache.has(key) ? Promise.resolve(cache.get(key) as T) : load());

export function useResource<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(() => cache.get(key) as T | undefined);
  const [error, setError] = useState<Error | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => subscribe(() => setVersion((v) => v + 1)), []);

  useEffect(() => {
    let alive = true;
    if (cache.has(key)) setData(cache.get(key) as T);
    load()
      .then((d) => {
        cache.set(key, d);
        if (alive) { setData(d); setError(null); }
      })
      .catch((e: Error) => alive && setError(e));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  // Nothing to show yet: try again by itself when the connection is back, or when you come back to the app.
  const stuck = !!error && data === undefined;
  useEffect(() => {
    if (!stuck) return;
    const again = () => { if (document.visibilityState === 'visible') setVersion((v) => v + 1); };
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    return () => { window.removeEventListener('online', again); document.removeEventListener('visibilitychange', again); };
  }, [stuck]);

  const reload = useCallback(() => invalidate(key), [key]);
  return { data, error, loading: data === undefined && !error, reload };
}
