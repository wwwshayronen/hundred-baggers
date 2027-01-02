import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackLayer } from '../app/router.ts';
import { Icon } from './Icon.tsx';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Bottom sheet: Escape, the backdrop and the phone's Back close it; body scroll locked while open. A real modal for keyboards and screen
 * readers: focus moves into it (its title, unless something inside already took focus), Tab stays inside, the page
 * behind is `inert`, and focus goes back to what opened it on close.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId();
  useBackLayer(open, onClose);
  const sheetRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  // Callers often pass a new onClose each render; the effect below must run once per opening, not per render.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // What opened the sheet (a word, an ⓘ) — read while rendering, before an autoFocus inside the sheet moves focus.
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) {
    const a = typeof document !== 'undefined' ? document.activeElement : null;
    openerRef.current = a instanceof HTMLElement && a !== document.body ? a : null;
  }
  wasOpen.current = open;

  useEffect(() => {
    if (!open) return;
    const sheet = sheetRef.current;
    const onKey = (e: KeyboardEvent) => {
      // Escape closes the sheet only — caught first, so the screen behind doesn't also take it as "go back".
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      // Tab stays inside the sheet.
      if (e.key !== 'Tab' || !sheet) return;
      const items = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const at = document.activeElement;
      if (e.shiftKey && (at === first || !sheet.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !sheet.contains(at))) { e.preventDefault(); first.focus(); }
    };
    const opener = openerRef.current;
    const root = document.getElementById('root');
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root?.setAttribute('inert', '');
    window.addEventListener('keydown', onKey, true);
    if (!sheet?.contains(document.activeElement)) headRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prev;
      root?.removeAttribute('inert');
      window.removeEventListener('keydown', onKey, true);
      // Focus goes back to what opened the sheet — unless the page moved on.
      if (opener?.isConnected && (document.activeElement === document.body || !document.activeElement || document.activeElement.closest('.sheet'))) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div ref={sheetRef} className="sheet" role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="sheet-grip" />
        <div className="spread" style={{ marginBottom: 14 }}>
          <h2 ref={headRef} id={id} className="title-l sheet-title" tabIndex={-1}>{title}</h2>
          <button className="icon-btn bare" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </>,
    document.body,
  );
}
