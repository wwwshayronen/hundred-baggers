import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { storage } from '../lib/storage.ts';
import { demoApi } from './demoApi.ts';
import { ApiError, httpApi } from './httpApi.ts';
import type { Api } from './types.ts';

/**
 * Picks the backend: the real server, or the demo when none answers
 * (or the user switched demo on in Setup).
 */
let demo = storage.get('hb.demo', false) || import.meta.env.VITE_DEMO === 'true';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setDemo(on: boolean) {
  demo = on;
  storage.set('hb.demo', on);
  cache.clear();
  emit();
}

/** True after the server rejected us for a missing/wrong APP_TOKEN. */
let needsToken = false;
export function clearNeedsToken() {
  needsToken = false;
  cache.clear();
  emit();
}
export const useNeedsToken = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => needsToken);

export const useDemo = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => demo);

/** Wraps every call: if no server is reachable, fall back to demo data. */
export const api: Api = new Proxy({} as Api, {
  get(_, key: keyof Api) {
    return async (...args: unknown[]) => {
      if (demo) return (demoApi[key] as (...a: unknown[]) => unknown)(...args);
      try {
        return await (httpApi[key] as (...a: unknown[]) => unknown)(...args);
      } catch (err) {
        // Emit only on the change, otherwise every listener refetches → 401 → emit… forever.
        if (err instanceof ApiError && err.status === 401 && !needsToken) {
          needsToken = true;
          emit();
        }
        const offline = err instanceof TypeError || (err instanceof ApiError && err.status === 0);
        // Online but nothing answers → no server deployed yet, show the demo.
        if (offline && navigator.onLine) {
          setDemo(true);
          return (demoApi[key] as (...a: unknown[]) => unknown)(...args);
        }
        throw err;
      }
    };
  },
});

/* ---------- tiny data-fetching hook with a shared cache ---------- */

const cache = new Map<string, unknown>();

export function invalidate(...keys: string[]) {
  keys.forEach((k) => cache.delete(k));
  emit();
}

export function useResource<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(() => cache.get(key) as T | undefined);
  const [error, setError] = useState<Error | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const l = () => setVersion((v) => v + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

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
