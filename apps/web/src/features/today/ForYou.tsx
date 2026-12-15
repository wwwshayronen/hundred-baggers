import type { Report } from '@hb/shared';
import { useId } from 'react';
import { href } from '../../app/router.ts';
import { alsoLabel, type FocusKind } from '../../lib/todayFocus.ts';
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
 * Today's "For you": one next step shown in full, everything else that's ready as a short list under it.
 * Snooze or finish the lead and the next one moves up. Nothing ready → nothing shown.
 */
export function ForYou({ report, owned }: { report?: Report; owned: number }) {
  const focus = useTodayFocus(report, owned);
  const headingId = useId();
  if (!focus.lead) return null;
  return (
    <>
      <LeadCard kind={focus.lead.kind} report={report} />
      {focus.rest.length > 0 && (
        <section className="card also rise" aria-labelledby={headingId}>
          <h2 id={headingId} className="eyebrow also-title">{alsoLabel(focus)}</h2>
          <ul className="since-list">
            {focus.rest.map((i) => (
              <li key={i.kind}>
                <a className="since-row" href={href(i.to)}>
                  <span className="since-icon" aria-hidden="true"><Icon name={i.icon} size={18} /></span>
                  <span className="since-text"><b>{i.title}</b><span className="faint">{i.sub}</span></span>
                  <Icon name="chevron" size={16} />
                </a>
              </li>
            ))}
          </ul>
          {focus.hidden > 0 && <p className="faint also-more">{focus.hidden} more after these — they move up as you go.</p>}
        </section>
      )}
    </>
  );
}
