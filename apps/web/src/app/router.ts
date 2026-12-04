import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/** Minimal hash router (#/today, #/report/:id …) with View Transitions. */
export type Route =
  | { name: 'today' }
  | { name: 'report'; id: string }
  | { name: 'compare'; a: string; b?: string }
  | { name: 'portfolio' }
  | { name: 'simulate' }
  | { name: 'history' }
  | { name: 'setup'; section?: 'notify' }
  | { name: 'learn'; term?: string }
  | { name: 'lesson'; id: string };

export function parse(hash: string): Route {
  const [, name = 'today', id, id2] = hash.replace(/^#/, '').split('/');
  switch (name) {
    case 'report': return id ? { name: 'report', id: decodeURIComponent(id) } : { name: 'today' };
    case 'compare': return id ? { name: 'compare', a: decodeURIComponent(id), b: id2 ? decodeURIComponent(id2) : undefined } : { name: 'history' };
    case 'lesson': return id ? { name: 'lesson', id: decodeURIComponent(id) } : { name: 'learn' };
    case 'learn': return id ? { name: 'learn', term: decodeURIComponent(id) } : { name: 'learn' };
    case 'portfolio':
    case 'simulate':
    case 'history':
      return { name };
    case 'setup': return id === 'notify' ? { name: 'setup', section: 'notify' } : { name: 'setup' };
    default: return { name: 'today' };
  }
}

export function href(r: Route): string {
  if (r.name === 'report') return `#/report/${encodeURIComponent(r.id)}`;
  if (r.name === 'compare') return `#/compare/${encodeURIComponent(r.a)}${r.b ? `/${encodeURIComponent(r.b)}` : ''}`;
  if (r.name === 'lesson') return `#/lesson/${encodeURIComponent(r.id)}`;
  if (r.name === 'learn') return `#/learn${r.term ? `/${encodeURIComponent(r.term)}` : ''}`;
  if (r.name === 'setup' && r.section) return `#/setup/${r.section}`;
  return `#/${r.name}`;
}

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
