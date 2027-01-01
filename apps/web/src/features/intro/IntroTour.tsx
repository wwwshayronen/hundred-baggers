import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { finishIntro, INTRO_STEPS, stepAt } from '../../lib/intro.ts';
import { useBackLayer, useBackSteps } from '../../app/router.ts';
import { Icon } from '../../ui/Icon.tsx';

/**
 * First-run "how this works" tour: four short pages for someone who has never
 * picked a stock. Skippable at any point; reopened from Setup.
 */
export function IntroTour() {
  const [i, setI] = useState(0);
  const { step, first, last, index } = stepAt(i);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishIntro();
      else if (e.key === 'ArrowRight') setI((n) => stepAt(n + 1).index);
      else if (e.key === 'ArrowLeft') setI((n) => stepAt(n - 1).index);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Move focus to each new page's title so screen readers read it.
  useEffect(() => headingRef.current?.focus(), [index]);

  const go = (n: number) => setI(stepAt(n).index);
  // The phone's Back: the page before, and out of the tour from its first page.
  useBackLayer(true, finishIntro);
  useBackSteps(index, go);

  return createPortal(
    <div
      className="intro"
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
      onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start == null || end == null || Math.abs(end - start) < 50) return;
        go(end < start ? index + 1 : index - 1);
      }}
    >
      <div className="intro-top">
        <span className="eyebrow" aria-live="polite">Step {index + 1} of {INTRO_STEPS.length}</span>
        {!last && <button className="btn small ghost" onClick={() => finishIntro()}>Skip</button>}
      </div>

      <div className="intro-page" key={step.id}>
        <div className="intro-icon" aria-hidden="true"><Icon name={step.icon} size={30} /></div>
        {step.id === 'what' && (
          <div className="intro-growth" aria-hidden="true">
            <span className="intro-from">$100</span>
            <span className="intro-arrow"><Icon name="chevron" size={18} /></span>
            <span className="intro-to">$10,000</span>
          </div>
        )}
        <div className="eyebrow intro-eyebrow">{step.eyebrow}</div>
        <h2 id="intro-title" ref={headingRef} tabIndex={-1} className="intro-title">{step.title}</h2>
        <p className="intro-body">{step.body}</p>
        <ul className="intro-points">
          {step.points.map((p) => (
            <li key={p}><span className="intro-check" aria-hidden="true"><Icon name="check" size={14} strokeWidth={2.4} /></span>{p}</li>
          ))}
        </ul>
      </div>

      <div className="intro-foot">
        <div className="intro-dots" aria-hidden="true">
          {INTRO_STEPS.map((s, n) => <span key={s.id} className={n === index ? 'on' : undefined} />)}
        </div>
        <div className="intro-actions">
          {!first && <button className="btn" onClick={() => go(index - 1)} aria-label="Previous step"><Icon name="back" size={18} /></button>}
          {last
            ? <button className="btn primary block" onClick={() => finishIntro()}>Start exploring</button>
            : <button className="btn primary block" onClick={() => go(index + 1)}>Next</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
