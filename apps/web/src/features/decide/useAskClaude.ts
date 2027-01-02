import type { DigQuestion, Report } from '@hb/shared';
import { api, invalidate } from '../../api/index.ts';
import { answeredQuestion, digToast } from '../../lib/digQuestion.ts';
import { useToast } from '../../ui/Toast.tsx';

/** Ask Claude to dig into a question (or change the one waiting). Resolves to whether it was saved; says so either way (`quiet`: only if it failed). */
export function useAskClaude(report: Report, { quiet = false } = {}): (question: DigQuestion | undefined) => Promise<boolean> {
  const toast = useToast();
  return async (question) => {
    // Replacing a question still waiting for its answer is a change; asking again after an answer is a new question.
    const changed = report.status === 'researching' && !answeredQuestion(report);
    try {
      await api.decide(report.id, { action: 'keep-researching', question });
      invalidate('today', 'reports', `report:${report.id}`);
      if (!quiet) toast(digToast(report.ticker, question, changed, report.mustGoRight));
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    }
  };
}
