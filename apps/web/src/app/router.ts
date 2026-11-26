import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/** Minimal hash router (#/today, #/report/:id …) with View Transitions. */
export type Route =
  | { name: 'today' }
  | { name: 'report'; id: string }
  | { name: 'portfolio' }
  | { name: 'simulate' }
  | { name: 'history' }
  | { name: 'setup' };

export function parse(hash: string): Route {
  const [, name = 'today', id] = hash.replace(/^#/, '').split('/');
  switch (name) {
    case 'report': return id ? { name: 'report', id: decodeURIComponent(id) } : { name: 'today' };
    case 'portfolio':
    case 'simulate':
    case 'history':
    case 'setup':
      return { name };
    default: return { name: 'today' };
  }
}

export const href = (r: Route) => (r.name === 'report' ? `#/report/${encodeURIComponent(r.id)}` : `#/${r.name}`);

let current = location.hash;
const subs = new Set<() => void>();

window.addEventListener('hashchange', () => {
  const apply = () => {
    current = location.hash;
    flushSync(() => subs.forEach((s) => s()));
    window.scrollTo({ top: 0 });
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(apply);
  else apply();
});

export function navigate(r: Route) {
  location.hash = href(r);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => current);
  return parse(hash);
}
