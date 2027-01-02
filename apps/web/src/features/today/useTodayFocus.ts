import type { Report } from '@hb/shared';
import { useMemo } from 'react';
import { api, useDemo, useResource } from '../../api/index.ts';
import { LESSONS, SNOOZE_DAYS, snoozeNudge, summarize, useCourseProgress, useNudgeSnoozed } from '../../lib/course.ts';
import { agoText, CARD_REST_DAYS, offerLookBack, ROUND_SIZE } from '../../lib/lookBack.ts';
import { RECHECK_DAYS, planNudge } from '../../lib/moneyPlan.ts';
import { offerTodayPractice, questionsOn, skipTodayPractice, usePractice, useSkippedPractice } from '../../lib/practice.ts';
import { todayFocus, type FocusItem, type TodayFocus } from '../../lib/todayFocus.ts';
import { VERDICT_SHORT, tipName, todayTipAnswer } from '../../lib/yourTips.ts';
import { talksWaiting } from '../../lib/talks.ts';
import { useTalks } from '../share/useTalks.ts';
import { snoozeLookBack, useLookBack, useLookBackSnooze } from '../lookback/useLookBack.ts';
import { dismissPlanNudge, keepPlanAsIs, useMoneyPlan, usePlanNudgeDismissed } from '../plan/planStore.ts';

/**
 * Everything personal that's ready on Today, as one ordered list (see `lib/todayFocus.ts`). Each source keeps its own
 * rules for when it shows (snoozes, rests, once per pick); this only gathers them. Sources still loading simply
 * aren't ready yet — Today never waits on them.
 */
export function useTodayFocus(report: Report | undefined, owned: number, listedAbove?: ReadonlySet<string>): TodayFocus {
  const demo = useDemo();
  const { data: tips } = useResource('tips', api.tips);
  const talks = useTalks();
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
        kind: 'tip-answer', icon: 'search', to: { name: 'tips', key: tip.tip.key }, sinceKey: `t-${tip.tip.key}`,
        title: `Claude answered your tip on ${tipName(tip.tip)}`,
        sub: `Your tip · ${VERDICT_SHORT[tip.tip.answer!.verdict]}${tip.more ? ` · ${tip.more} more` : ''}`,
      });
    }

    const asked = talks ? talksWaiting(talks, new Date(), report?.id)[0] : undefined;
    if (asked) {
      ready.push({
        kind: 'talk', icon: 'share', to: { name: 'report', id: asked.id, tab: 'story', focus: ['call'] },
        title: `What did they say about ${asked.ticker}?`, sub: `You sent it ${agoText(asked.askedAt)} · note their answer`,
      });
    }

    if (look && offerLookBack({ due: look.due.length, log: look.log, snoozedAt: lookSnoozedAt })) {
      const n = look.due.length;
      ready.push({
        kind: 'look-back', icon: 'calendar', to: { name: 'lookback' }, sinceKey: 'lookback',
        title: n === 1 ? 'Look back on 1 call' : `Look back on ${n} calls`,
        sub: `Same call today? · about ${Math.min(n, ROUND_SIZE)} min`,
        later: { label: 'Not now', note: `Hidden for ${CARD_REST_DAYS / 7} weeks · always in History`, run: () => snoozeLookBack(demo) },
      });
    }

    const nudge = planNudge({ plan, dismissed: planDismissed, owned, lessonsDone: course.done });
    if (nudge === 'recheck' && plan) {
      ready.push({
        kind: 'plan-recheck', icon: 'calendar', to: { name: 'plan', step: 'ready' }, title: 'Your money plan: ready now?', sub: 'Check in on the steps you said come first',
        later: { label: 'Not yet', note: `Same answers · we’ll ask again in ${RECHECK_DAYS} days`, run: () => keepPlanAsIs(plan, demo) },
      });
    } else if (nudge === 'make') {
      ready.push({
        kind: 'plan-make', icon: 'shield', to: { name: 'plan' }, title: 'How much should go into each stock?', sub: 'Your money plan · 2 min',
        later: { label: 'Not now', note: 'Hidden · your money plan is always in My 10', run: () => dismissPlanNudge(demo) },
      });
    }

    if (course.next && !lessonSnoozed) {
      const n = LESSONS.indexOf(course.next) + 1;
      ready.push({
        kind: 'lesson', icon: 'book', to: { name: 'lesson', id: course.next.id },
        title: course.next.title, sub: `Lesson ${n} of ${course.total} · ${course.next.minutes} min`,
        later: { label: 'Not now', note: `Hidden for ${SNOOZE_DAYS} days · the course is always in Learn, at the top`, run: () => snoozeNudge() },
      });
    }

    if (report && offerTodayPractice({ reportId: report.id, questions, courseDone: !course.next, progress: practice, skipped: practiceSkipped })) {
      ready.push({ kind: 'practice', icon: 'sparkle', to: { name: 'practice', lead: report.id }, title: `Practice on ${report.ticker}’s numbers`, sub: 'A few quick questions · about 2 min',
        later: { label: 'Not now', note: 'Hidden for today · practice is always in Learn', run: () => skipTodayPractice(report.id) },
      });
    }

    return todayFocus(ready, listedAbove);
  }, [listedAbove, demo, tips, talks, look, lookSnoozedAt, plan, planDismissed, owned, course.done, course.next, course.total, lessonSnoozed, report, questions, practice, practiceSkipped]);
}
