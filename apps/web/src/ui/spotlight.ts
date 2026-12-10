import { useEffect } from 'react';

/**
 * Point something out after arriving from a link (e.g. a lesson's "Try it"):
 * scroll the first element marked `data-spot="<id>"` into view and outline every
 * matching one for a moment. Elements opt in with the `data-spot` attribute.
 */
export function useSpotlight(ids: string[] | undefined, ready = true) {
  const key = ids?.join() ?? '';
  useEffect(() => {
    if (!key || !ready) return;
    const wanted = key.split(',');
    let clear: number | undefined;
    // Wait a beat: the router scrolls to the top right after a screen mounts.
    const start = window.setTimeout(() => {
      const els = wanted.flatMap((id) => [...document.querySelectorAll<HTMLElement>(`[data-spot="${CSS.escape(id)}"]`)]);
      if (!els.length) return;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Centre small things; show the top of anything taller than most of the screen.
      const r = els[0]!.getBoundingClientRect();
      const gap = r.height > window.innerHeight * 0.7 ? 24 : (window.innerHeight - r.height) / 2;
      window.scrollTo({ top: Math.max(0, r.top + window.scrollY - gap), behavior: reduce ? 'auto' : 'smooth' });
      els.forEach((el) => el.classList.add('spotlight'));
      clear = window.setTimeout(() => els.forEach((el) => el.classList.remove('spotlight')), 3200);
    }, 120);
    return () => { window.clearTimeout(start); window.clearTimeout(clear); };
  }, [key, ready]);
}
