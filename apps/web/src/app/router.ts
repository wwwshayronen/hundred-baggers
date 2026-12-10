import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { href, parse, type Route } from './routes.ts';

/** Minimal hash router (#/today, #/report/:id …) with View Transitions. Routes live in routes.ts. */
export { href, parse };
export type { ReportTab, Route } from './routes.ts';

let current = location.hash;
const subs = new Set<() => void>();

window.addEventListener('hashchange', () => {
  const apply = () => {
    current = location.hash;
    flushSync(() => subs.forEach((s) => s()));
    window.scrollTo({ top: 0 });
  };
  type Transition = { ready?: Promise<unknown>; finished?: Promise<unknown> };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => Transition | undefined };
  if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Tapping quickly skips the previous transition; that's expected, not an error.
    const t = doc.startViewTransition(apply);
    t?.ready?.catch(() => {});
    t?.finished?.catch(() => {});
  } else apply();
});

export function navigate(r: Route) {
  location.hash = href(r);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => current);
  return parse(hash);
}
