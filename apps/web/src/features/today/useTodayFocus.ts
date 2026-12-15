import type { Report } from '@hb/shared';
import { useMemo } from 'react';
import { api, useResource } from '../../api/index.ts';
import { LESSONS, summarize, useCourseProgress, useNudgeSnoozed } from '../../lib/course.ts';
import { offerLookBack, ROUND_SIZE } from '../../lib/lookBack.ts';
import { planNudge } from '../../lib/moneyPlan.ts';
import { offerTodayPractice, questionsOn, usePractice, useSkippedPractice } from '../../lib/practice.ts';
import { todayFocus, type FocusItem, type TodayFocus } from '../../lib/todayFocus.ts';
import { VERDICT_SHORT, tipName, todayTipAnswer } from '../../lib/yourTips.ts';
import { useLookBack, useLookBackSnooze } from '../lookback/useLookBack.ts';
import { useMoneyPlan, usePlanNudgeDismissed } from '../plan/planStore.ts';

/**
 * Everything personal that's ready on Today, as one ordered list (see `lib/todayFocus.ts`). Each source keeps its own
 * rules for when it shows (snoozes, rests, once per pick); this only gathers them. Sources still loading simply
 * aren't ready yet — Today never waits on them.
 */
export function useTodayFocus(report: Report | undefined, owned: number): TodayFocus {
  const { data: tips } = useResource('tips', api.tips);
  const look = useLookBack();
  const lookSnoozedAt = useLookBackSnooze();
  const plan = useMoneyPlan();
  const planDismissed = usePlanNudgeDismissed();
  const course = summarize(useCourseProgress());
  const lessonSnoozed = useNudgeSnoozed();
  const practice = usePractice();
  const practiceSkipped = useSkippedPractice();
  const questions = useMemo(() => (report ? questionsOn(report) : 0), [report]);

  return useMemo(() => {
    const ready: FocusItem[] = [];

    const tip = tips ? todayTipAnswer(tips) : null;
    if (tip) {
      ready.push({
        kind: 'tip-answer', icon: 'search', to: { name: 'tips', key: tip.tip.key },
        title: `Claude answered your tip on ${tipName(tip.tip)}`,
        sub: `Your tip · ${VERDICT_SHORT[tip.tip.answer!.verdict]}${tip.more ? ` · ${tip.more} more` : ''}`,
      });
    }

    if (look && offerLookBack({ due: look.due.length, log: look.log, snoozedAt: lookSnoozedAt })) {
      const n = look.due.length;
      ready.push({
        kind: 'look-back', icon: 'calendar', to: { name: 'lookback' },
        title: n === 1 ? 'Look back on 1 call' : `Look back on ${n} calls`,
        sub: `Same call today? · about ${Math.min(n, ROUND_SIZE)} min`,
      });
    }

    const nudge = planNudge({ plan, dismissed: planDismissed, owned, lessonsDone: course.done });
    if (nudge === 'recheck' && plan) {
      ready.push({ kind: 'plan-recheck', icon: 'calendar', to: { name: 'plan', step: 'ready' }, title: 'Your money plan: ready now?', sub: 'Check in on the steps you said come first' });
    } else if (nudge === 'make') {
      ready.push({ kind: 'plan-make', icon: 'shield', to: { name: 'plan' }, title: 'How much should go into each stock?', sub: 'Your money plan · 2 min' });
    }

    if (course.next && !lessonSnoozed) {
      const n = LESSONS.indexOf(course.next) + 1;
      ready.push({
        kind: 'lesson', icon: 'book', to: { name: 'lesson', id: course.next.id },
        title: course.next.title, sub: `Lesson ${n} of ${course.total} · ${course.next.minutes} min`,
      });
    }

    if (report && offerTodayPractice({ reportId: report.id, questions, courseDone: !course.next, progress: practice, skipped: practiceSkipped })) {
      ready.push({ kind: 'practice', icon: 'sparkle', to: { name: 'practice', lead: report.id }, title: `Practice on ${report.ticker}’s numbers`, sub: 'A few quick questions · about 2 min' });
    }

    return todayFocus(ready);
  }, [tips, look, lookSnoozedAt, plan, planDismissed, owned, course.done, course.next, course.total, lessonSnoozed, report, questions, practice, practiceSkipped]);
}
