import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { href, parse, type Route } from './routes.ts';

/** Minimal hash router (#/today, #/report/:id …) with View Transitions. Routes live in routes.ts. */
export { href, parse };
export type { ReportTab, Route } from './routes.ts';

/**
 * Back returns you to where you were in a long list. Each page you open gets a number in the browser's history; a page
 * that already has one was reached with Back (or Forward), not with a link.
 */
const KEEPS_PLACE = new Set<Route['name']>(['history', 'find']);
const places = new Map<number, number>();
let entries = Date.now();
const entryNo = (): number | undefined => (history.state as { hb?: number } | null)?.hb;
function claimEntry(): number {
  const n = ++entries;
  history.replaceState({ ...(history.state as object | null), hb: n }, '');
  return n;
}
let entry = entryNo() ?? claimEntry();
let place: number | null = null;

/** How far down this page was when you left it, if you came back to it. Null: opened fresh. */
export const placeKept = (): number | null => place;

let current = location.hash;
const subs = new Set<() => void>();

window.addEventListener('hashchange', () => {
  if (KEEPS_PLACE.has(parse(current).name)) places.set(entry, window.scrollY);
  const known = entryNo();
  entry = known ?? claimEntry();
  place = known !== undefined && KEEPS_PLACE.has(parse(location.hash).name) ? places.get(known) ?? null : null;
  const apply = () => {
    current = location.hash;
    flushSync(() => subs.forEach((s) => s()));
    window.scrollTo({ top: place ?? 0 });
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
