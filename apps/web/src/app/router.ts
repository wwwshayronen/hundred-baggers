import { useEffect, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { createBack, trailAfter } from './back.ts';
import { href, parse, type Route } from './routes.ts';

/** Minimal hash router (#/today, #/report/:id …) with View Transitions. Routes live in routes.ts, Back in back.ts. */
export { href, parse };
export type { ReportTab, Route } from './routes.ts';

// The app decides where a page starts (top, or your place in a list). The browser's own guess would make the page
// jump when Back closes a sheet.
history.scrollRestoration = 'manual';

/** The app opened without an address shows Today. */
const HOME = href({ name: 'today' });
let ids = Date.now();
const back = createBack({
  state: () => history.state,
  hash: () => location.hash || HOME,
  push: (s) => history.pushState(s, ''),
  replace: (s, hash) => history.replaceState(s, '', hash),
  go: (n) => history.go(n),
  swap: (hash) => location.replace(hash),
  newId: () => ++ids,
});

/**
 * Back returns you to where you were in a long list. Each page you open has a number in the browser's history; a page
 * that already has one was reached with Back (or Forward), not with a link.
 */
const KEEPS_PLACE = new Set<Route['name']>(['history', 'find']);
const places = new Map<number, number>();
let place: number | null = null;

/** How far down this page was when you left it, if you came back to it. Null: opened fresh. */
export const placeKept = (): number | null => place;

let current = location.hash;
const subs = new Set<() => void>();

window.addEventListener('popstate', () => back.moved());
window.addEventListener('hashchange', (e) => {
  const was = back.here();
  const { show, left, known } = back.arrived(new URL(e.newURL).hash || HOME);
  if (!show) return;
  if (KEEPS_PLACE.has(parse(was).name)) places.set(left, window.scrollY);
  place = known && KEEPS_PLACE.has(parse(location.hash).name) ? places.get(back.at().hb) ?? null : null;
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

/** The address follows what you're looking at (a report's part, your picks) without adding a page. */
export const renameRoute = (r: Route) => back.rename(href(r));

/** ← and ✕: the page you came from, or `fallback` when the app was opened right here (a notification, a shared link). */
export const goBack = (fallback: Route) => back.back(href(fallback));

/** Finished here: on to `r` without leaving this page behind for Back to reopen. */
export const leaveTo = (r: Route) => back.leaveTo(href(r));

/** A link that leaves for good: an ordinary address, and `leaveTo` when simply tapped. */
export const leaveLink = (r: Route) => ({
  href: href(r),
  onClick: (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    leaveTo(r);
  },
});

/** While `open`, the phone's Back closes this (calls `close`) instead of leaving the page. */
export function useBackLayer(open: boolean, close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => (open ? back.open(() => ref.current()) : undefined), [open]);
}

/**
 * In a flow of steps, the phone's Back returns to the step you were on before, and leaves from the first one.
 * `before`: steps already behind you when it opens (a resumed flow). `done`: nothing to go back to any more.
 */
export function useBackSteps(step: number, goTo: (step: number) => void, { before = [], done = false }: { before?: number[]; done?: boolean } = {}) {
  const trail = useRef(before);
  const last = useRef(step);
  const stops = useRef<(() => void)[]>([]);
  const ref = useRef(goTo);
  ref.current = goTo;
  useEffect(() => {
    trail.current = done ? [] : trailAfter(trail.current, last.current, step);
    last.current = step;
    while (stops.current.length > trail.current.length) stops.current.pop()!();
    while (stops.current.length < trail.current.length) {
      const n = stops.current.length;
      stops.current.push(back.open(() => ref.current(trail.current[n]!)));
    }
  }, [step, done]);
  useEffect(() => () => { while (stops.current.length) stops.current.pop()!(); }, []);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => current);
  return parse(hash);
}
