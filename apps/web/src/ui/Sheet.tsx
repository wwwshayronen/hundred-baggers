import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon.tsx';

/** Bottom sheet: Escape / backdrop closes, body scroll locked while open. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId();
  // Callers often pass a new onClose each render; the effect below must run once per opening, not per render.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    // Escape closes the sheet only — caught first, so the screen behind doesn't also take it as "go back".
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      closeRef.current();
    };
    const prev = document.body.style.overflow;
    // Focus goes back to what opened the sheet (a word, an ⓘ) when it closes — unless the page moved on.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey, true);
      if (opener?.isConnected && (document.activeElement === document.body || !document.activeElement || document.activeElement.closest('.sheet'))) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="sheet-grip" />
        <div className="spread" style={{ marginBottom: 14 }}>
          <h2 id={id} className="title-l">{title}</h2>
          <button className="icon-btn bare" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </>,
    document.body,
  );
}
