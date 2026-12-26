import type { Report } from '@hb/shared';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { href } from '../../app/router.ts';
import { alsoLabel, leadWhy, type FocusItem, type FocusKind } from '../../lib/todayFocus.ts';
import { useToast } from '../../ui/Toast.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NextLessonCard } from '../learn/NextLessonCard.tsx';
import { TodayPracticeCard } from '../learn/TodayPracticeCard.tsx';
import { LookBackTodayCard } from '../lookback/LookBackTodayCard.tsx';
import { MakePlanCard, RecheckCard } from '../plan/PlanNudgeCard.tsx';
import { TalkTodayCard } from './TalkTodayCard.tsx';
import { TipAnswerToday } from './TipAnswerToday.tsx';
import { useTodayFocus } from './useTodayFocus.ts';

/** The full card for whatever leads today — each keeps its own actions ("Not now", "Read the answer"…). */
function LeadCard({ kind, report }: { kind: FocusKind; report?: Report }) {
  switch (kind) {
    case 'tip-answer': return <TipAnswerToday />;
    case 'talk': return <TalkTodayCard pickId={report?.id} />;
    case 'look-back': return <LookBackTodayCard />;
    case 'plan-recheck': return <RecheckCard />;
    case 'plan-make': return <MakePlanCard />;
    case 'lesson': return <NextLessonCard />;
    case 'practice': return report ? <TodayPracticeCard report={report} /> : null;
  }
}

/**
 * Only a change right after you tapped or pressed something is "you moved on". Sources settling while Today loads
 * (a tip answer arriving, the strip taking something) never slide, speak or move focus.
 */
const AFTER_INPUT_MS = 1500;
let lastInput = -Infinity;
if (typeof document !== 'undefined') {
  const mark = () => { lastInput = performance.now(); };
  document.addEventListener('pointerdown', mark, true);
  document.addEventListener('keydown', mark, true);
}

/** Holds the lead card. When it took over from one that just went, it slides up quickly instead of the slow page rise. */
function LeadSlot({ movedUp, children }: { movedUp: boolean; children: ReactNode }) {
  const [moved] = useState(movedUp);
  return <div className={moved ? 'for-you-lead moved-up' : 'for-you-lead'}>{children}</div>;
}

/**
 * One "Also for you" row: the link, and a small ⋯ button that opens "Not now" right under it (the same snooze the
 * full card uses, with what it means in one faint line). Esc closes it and puts you back on the ⋯ button.
 */
function AlsoRow({ item, entering, onHidden }: { item: FocusItem; entering: boolean; onHidden: () => void }) {
  const [open, setOpen] = useState(false);
  const [slideIn] = useState(entering); // fixed at mount, so a later render never cuts the slide short
  const toast = useToast();
  const panelId = useId();
  const moreRef = useRef<HTMLButtonElement>(null);
  const actRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) actRef.current?.focus(); }, [open]);
  const close = () => { setOpen(false); moreRef.current?.focus(); };
  const later = item.later;
  return (
    <li className={slideIn ? 'also-item row-in' : 'also-item'}>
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
  const [said, setSaid] = useState('');
  // What was on screen last time, so only a real "moved up" (something you finished or snoozed went, and the next one
  // took its place, just after you tapped something) slides or speaks.
  const prev = useRef<{ lead: FocusKind | null; rows: ReadonlySet<FocusKind> } | null>(null);
  const leadKind = focus.lead?.kind ?? null;
  const leadTitle = focus.lead?.title ?? '';
  const nowKinds = new Set<FocusKind>([...(leadKind ? [leadKind] : []), ...focus.rest.map((i) => i.kind)]);
  const before = prev.current;
  const settled = !!before && performance.now() - lastInput < AFTER_INPUT_MS;
  const went = settled && [...(before.lead ? [before.lead] : []), ...before.rows].some((k) => !nowKinds.has(k));
  const leadWent = settled && !!before.lead && !nowKinds.has(before.lead);

  useEffect(() => {
    prev.current = { lead: leadKind, rows: new Set(focus.rest.map((i) => i.kind)) };
    if (!leadWent) return;
    // The lead went — finished or snoozed from its own card. Say what moved up, and if its button took focus with it,
    // land on the new lead's heading (or, with nothing left, on what follows For you) instead of the top of the page.
    setSaid(leadKind ? `Up next: ${leadTitle}` : 'That’s everything for you today.');
    const a = document.activeElement;
    if (a && a !== document.body && a.isConnected) return;
    requestAnimationFrame(() => {
      const to = document.querySelector<HTMLElement>('.for-you-lead h2') ?? document.querySelector<HTMLElement>('a.today-tip');
      if (!to) return;
      if (to.tagName === 'H2' && !to.hasAttribute('tabindex')) to.setAttribute('tabindex', '-1');
      to.focus({ preventScroll: true });
    });
  });

  const live = <p className="sr-only" role="status">{said}</p>;
  if (!focus.lead) return live;
  const why = leadWhy(focus);
  const movedUp = leadWent;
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
      {live}
      {why && <p className="focus-why" tabIndex={-1}><b>Up first</b> · {why}</p>}
      <LeadSlot key={leadKind} movedUp={movedUp}><LeadCard kind={focus.lead.kind} report={report} /></LeadSlot>
      {focus.rest.length > 0 && (
        <section className="card also rise" aria-labelledby={headingId}>
          <h2 id={headingId} ref={headRef} tabIndex={-1} className="eyebrow also-title">{alsoLabel(focus)}</h2>
          {/* role="list": Safari drops list semantics from an unstyled list, and "1 of 3" helps here */}
          <ul className="since-list" role="list">
            {focus.rest.map((i) => <AlsoRow key={i.kind} item={i} entering={went && !before!.rows.has(i.kind)} onHidden={hidden} />)}
          </ul>
          {focus.hidden > 0 && <p className="faint also-more">{focus.hidden} more after these — they move up as you go.</p>}
        </section>
      )}
    </>
  );
}
