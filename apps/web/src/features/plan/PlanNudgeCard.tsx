import { useDemo } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { summarize, useCourseProgress } from '../../lib/course.ts';
import { RECHECK_DAYS, planNudge, recheckCopy } from '../../lib/moneyPlan.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { NextLessonCard } from '../learn/NextLessonCard.tsx';
import { dismissPlanNudge, keepPlanAsIs, useMoneyPlan, usePlanNudgeDismissed } from './planStore.ts';

/**
 * Today shows at most one "next step" card below the research: the money plan when it's due (an invite once
 * you've started, or a "ready now?" check-in for a "not yet" plan), otherwise the next lesson.
 */
export function NextStepCard({ owned }: { owned: number }) {
  const plan = useMoneyPlan();
  const dismissed = usePlanNudgeDismissed();
  const lessonsDone = summarize(useCourseProgress()).done;
  const nudge = planNudge({ plan, dismissed, owned, lessonsDone });
  if (nudge === 'make') return <MakePlanCard />;
  if (nudge === 'recheck' && plan) return <RecheckCard />;
  return <NextLessonCard />;
}

function MakePlanCard() {
  const demo = useDemo();
  const toast = useToast();
  return (
    <section className="card rise next-lesson" aria-labelledby="plan-nudge-title">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="next-lesson-icon" aria-hidden="true"><Icon name="shield" size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>Before real money goes in</div>
          <h2 id="plan-nudge-title" className="title-m" style={{ marginTop: 2 }}>How much should go into each stock?</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>
            Four honest questions about your money, then one number for your 10 — and what that means per stock.
          </p>
        </div>
      </div>
      <p className="faint next-lesson-meta">2 min · {demo ? 'kept with the demo' : 'saved to your account, never shared'}</p>
      <div className="row" style={{ gap: 8 }}>
        <a className="btn primary" style={{ flex: 1 }} href={href({ name: 'plan' })}>Make my money plan</a>
        <button
          type="button"
          className="btn ghost"
          onClick={() => { dismissPlanNudge(demo); toast('Hidden · your money plan is always in My 10'); }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}

function RecheckCard() {
  const demo = useDemo();
  const toast = useToast();
  const plan = useMoneyPlan()!;
  const { when, steps } = recheckCopy(plan);
  return (
    <section className="card rise next-lesson" aria-labelledby="plan-recheck-title">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="next-lesson-icon" aria-hidden="true"><Icon name="calendar" size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>Your money plan · checking in</div>
          <h2 id="plan-recheck-title" className="title-m" style={{ marginTop: 2 }}>Ready now?</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>
            On {when} you said {steps.length > 1 ? 'a couple of steps come' : 'one step comes'} first:
          </p>
        </div>
      </div>
      <ul className="plan-recheck-steps">
        {steps.map((s) => <li key={s}>{s}</li>)}
      </ul>
      <p className="faint next-lesson-meta">No rush — waiting is the smart order. Tracking stocks in the app is fine meanwhile.</p>
      <div className="row" style={{ gap: 8 }}>
        <a className="btn primary" style={{ flex: 1 }} href={href({ name: 'plan', step: 'ready' })}>Update my answers</a>
        <button
          type="button"
          className="btn ghost"
          onClick={() => { keepPlanAsIs(plan, demo); toast(`OK — we’ll ask again in ${RECHECK_DAYS} days`); }}
        >
          Not yet
        </button>
      </div>
    </section>
  );
}
