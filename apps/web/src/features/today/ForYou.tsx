import type { Report } from '@hb/shared';
import { useEffect, useId, useRef, useState } from 'react';
import { href } from '../../app/router.ts';
import { alsoLabel, leadWhy, type FocusItem, type FocusKind } from '../../lib/todayFocus.ts';
import { useToast } from '../../ui/Toast.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NextLessonCard } from '../learn/NextLessonCard.tsx';
import { TodayPracticeCard } from '../learn/TodayPracticeCard.tsx';
import { LookBackTodayCard } from '../lookback/LookBackTodayCard.tsx';
import { MakePlanCard, RecheckCard } from '../plan/PlanNudgeCard.tsx';
import { TipAnswerToday } from './TipAnswerToday.tsx';
import { useTodayFocus } from './useTodayFocus.ts';

/** The full card for whatever leads today — each keeps its own actions ("Not now", "Read the answer"…). */
function LeadCard({ kind, report }: { kind: FocusKind; report?: Report }) {
  switch (kind) {
    case 'tip-answer': return <TipAnswerToday />;
    case 'look-back': return <LookBackTodayCard />;
    case 'plan-recheck': return <RecheckCard />;
    case 'plan-make': return <MakePlanCard />;
    case 'lesson': return <NextLessonCard />;
    case 'practice': return report ? <TodayPracticeCard report={report} /> : null;
  }
}

/**
 * One "Also for you" row: the link, and a small ⋯ button that opens "Not now" right under it (the same snooze the
 * full card uses, with what it means in one faint line). Esc closes it and puts you back on the ⋯ button.
 */
function AlsoRow({ item, onHidden }: { item: FocusItem; onHidden: () => void }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const panelId = useId();
  const moreRef = useRef<HTMLButtonElement>(null);
  const actRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) actRef.current?.focus(); }, [open]);
  const close = () => { setOpen(false); moreRef.current?.focus(); };
  const later = item.later;
  return (
    <li className="also-item">
      <div className="also-line">
        <a className="since-row" href={href(item.to)}>
          <span className="since-icon" aria-hidden="true"><Icon name={item.icon} size={18} /></span>
          <span className="since-text"><b>{item.title}</b><span className="faint">{item.sub}</span></span>
          <Icon name="chevron" size={16} />
        </a>
        {later && (
          <button
            ref={moreRef} type="button" className="also-more-btn" aria-expanded={open} aria-controls={panelId}
            aria-label={`More options: ${item.title}`} onClick={() => setOpen((o) => !o)}
          >
            <span aria-hidden="true">⋯</span>
          </button>
        )}
      </div>
      {later && open && (
        <div id={panelId} className="also-later" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
          <span className="faint">{later.note}</span>
          <button
            ref={actRef} type="button" className="btn small ghost"
            onClick={() => { later.run(); toast(later.note); onHidden(); }}
          >
            {later.label}
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Today's "For you": one next step shown in full, everything else that's ready as a short list under it.
 * Snooze or finish the lead and the next one moves up. Nothing ready → nothing shown. Anything "Since your last
 * visit" is already listing (`listedAbove`) is left out, so nothing shows twice.
 */
export function ForYou({ report, owned, listedAbove }: { report?: Report; owned: number; listedAbove?: ReadonlySet<string> }) {
  const focus = useTodayFocus(report, owned, listedAbove);
  const headingId = useId();
  const headRef = useRef<HTMLHeadingElement>(null);
  if (!focus.lead) return null;
  const why = leadWhy(focus);
  // A row hidden from its ⋯ menu is gone: land keyboard and screen reader users on the list's heading.
  // If that was the last row, the list is gone too: land on the lead card's heading instead.
  const hidden = () => requestAnimationFrame(() => {
    const to = headRef.current ?? document.querySelector<HTMLElement>('.for-you-lead h2');
    if (!to) return;
    if (!to.hasAttribute('tabindex')) to.setAttribute('tabindex', '-1');
    to.focus({ preventScroll: true });
  });
  return (
    <>
      {why && <p className="focus-why" tabIndex={-1}><b>Up first</b> · {why}</p>}
      <div className="for-you-lead"><LeadCard kind={focus.lead.kind} report={report} /></div>
      {focus.rest.length > 0 && (
        <section className="card also rise" aria-labelledby={headingId}>
          <h2 id={headingId} ref={headRef} tabIndex={-1} className="eyebrow also-title">{alsoLabel(focus)}</h2>
          <ul className="since-list">
            {focus.rest.map((i) => <AlsoRow key={i.kind} item={i} onHidden={hidden} />)}
          </ul>
          {focus.hidden > 0 && <p className="faint also-more">{focus.hidden} more after these — they move up as you go.</p>}
        </section>
      )}
    </>
  );
}
