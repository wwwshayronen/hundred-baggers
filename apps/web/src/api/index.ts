import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { storage } from '../lib/storage.ts';
import { demoApi } from './demoApi.ts';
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
  emit();
}

export const useDemo = () => useSyncExternalStore(subscribe, () => demo);

export const api: Api = new Proxy({} as Api, {
  get(_, key: keyof Api) {
    return (...args: unknown[]) => ((demo ? demoApi : firestoreApi)[key] as (...a: unknown[]) => unknown)(...args);
  },
});

/* ---------- tiny data-fetching hook with a shared cache ---------- */

const cache = new Map<string, unknown>();

export function invalidate(...keys: string[]) {
  keys.forEach((k) => cache.delete(k));
  emit();
}

/** Call after sign-in/out so nothing from another account lingers. */
export function resetCache() {
  cache.clear();
  emit();
}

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

  const reload = useCallback(() => invalidate(key), [key]);
  return { data, error, loading: data === undefined && !error, reload };
}
