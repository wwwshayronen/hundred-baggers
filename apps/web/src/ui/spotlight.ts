import { useEffect } from 'react';

/** How far from the top of the screen a sticky bar stays: 0, or the phone's notch. */
export const stickyTop = (bar: HTMLElement): number => parseFloat(getComputedStyle(bar).top) || 0;

/** The part of the screen's top that a report's tabs will cover once `el`, which comes after them, is in view. */
function covered(el: HTMLElement): number {
  const bar = document.querySelector<HTMLElement>('.report-tabs');
  const after = bar && bar.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING;
  return after ? stickyTop(bar) + bar.offsetHeight : 0;
}

/**
 * Point something out: scroll the first element marked `data-spot="<id>"` into view and outline every matching one
 * for a moment. Some targets appear once their own data loads or their tab renders, so it looks again for up to ~2s.
 * Keeps clear of the report's tabs and the docked listening player, so what's pointed at isn't hidden under them. Returns a cancel.
 */
export function spotlight(wanted: string[], { focus = true, delay = 120 } = {}): () => void {
  let clear: number | undefined;
  let start: number | undefined;
  let tries = 0;
  let els: HTMLElement[] = [];
  const look = () => {
    els = wanted.flatMap((id) => [...document.querySelectorAll<HTMLElement>(`[data-spot="${CSS.escape(id)}"]`)]);
    if (!els.length) { if (++tries < 14) start = window.setTimeout(look, 150); return; }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The room on screen: under the report's tabs, above the listening player when one is docked.
    const head = covered(els[0]!);
    const player = document.querySelector('.listen-player')?.getBoundingClientRect();
    const room = (player ? Math.min(window.innerHeight, player.top - 8) : window.innerHeight) - head;
    // Centre small things; show the top of anything taller than most of the room.
    const r = els[0]!.getBoundingClientRect();
    const gap = head + (r.height > room * 0.7 ? (head ? 8 : 24) : (room - r.height) / 2);
    window.scrollTo({ top: Math.max(0, r.top + window.scrollY - gap), behavior: reduce ? 'auto' : 'smooth' });
    // A target can name what keyboard and screen-reader users land on (e.g. its heading).
    if (focus) els[0]!.querySelector<HTMLElement>('[data-spot-focus]')?.focus({ preventScroll: true });
    document.querySelectorAll('.spotlight').forEach((el) => el.classList.remove('spotlight'));
    els.forEach((el) => el.classList.add('spotlight'));
    clear = window.setTimeout(() => els.forEach((el) => el.classList.remove('spotlight')), 3200);
  };
  start = window.setTimeout(look, delay);
  return () => { window.clearTimeout(start); window.clearTimeout(clear); els.forEach((el) => el.classList.remove('spotlight')); };
}

/**
 * Point something out after arriving from a link (e.g. a lesson's "Try it"). Waits a beat: the router scrolls to
 * the top right after a screen mounts. Elements opt in with the `data-spot` attribute.
 */
export function useSpotlight(ids: string[] | undefined, ready = true) {
  const key = ids?.join() ?? '';
  useEffect(() => {
    if (!key || !ready) return;
    return spotlight(key.split(','));
  }, [key, ready]);
}
