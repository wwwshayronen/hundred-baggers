import type { Report } from '@hb/shared';
import { shortIdea } from './thesis.ts';

/**
 * "Before you add" — three honest questions shown in the Add sheet, so a beginner
 * buys with the bear case and their own sell rules in view. Never blocks the button.
 */

export type PreBuyId = 'explain' | 'risks' | 'hold';

export interface PreBuyCheck {
  id: PreBuyId;
  /** The statement the investor ticks, in the first person. */
  title: string;
  /** Why it matters, one line. */
  detail: string;
  /** Points from the research shown under the statement. */
  points: { label: string; items: string[] }[];
}

/** Checklist items the research couldn't tick — "Reasonable price: 27× free cash flow…". */
export function openQuestions(report: Pick<Report, 'checklist'>, n = 3): string[] {
  return report.checklist
    .filter((c) => c.status !== 'pass')
    .sort((a, b) => (a.status === 'fail' ? 0 : 1) - (b.status === 'fail' ? 0 : 1))
    .slice(0, n)
    .map((c) => (c.note.trim() ? `${c.label}: ${shortIdea(c.note, 80)}` : c.label));
}

export function preBuyChecks(report: Pick<Report, 'name' | 'checklist' | 'bear' | 'killSwitches'>): PreBuyCheck[] {
  const bear = report.bear.slice(0, 3).map((b) => shortIdea(b, 90));
  const open = openQuestions(report);
  const sell = report.killSwitches.slice(0, 3).map((k) => shortIdea(k, 90));
  return [
    {
      id: 'explain',
      title: `I can explain what ${report.name} does to a friend`,
      detail: 'If you can’t say how it makes money, you won’t know when the story breaks.',
      points: [],
    },
    {
      id: 'risks',
      title: 'I’ve read why it could fail',
      detail: 'Every pick has a bear case. Buying is fine — buying without reading it isn’t.',
      points: [
        ...(bear.length ? [{ label: 'Why it could fail', items: bear }] : []),
        ...(open.length ? [{ label: 'Still unproven', items: open }] : []),
      ],
    },
    {
      id: 'hold',
      title: 'I’d hold through a 50% drop — and I know what would make me sell',
      detail: 'Many 100-baggers fell by half or more on the way up. Decide your sell rules now, while you’re calm.',
      points: sell.length ? [{ label: 'Sell signals to watch', items: sell }] : [],
    },
  ];
}

/** One calm line under the questions, by how many are ticked. */
export function preBuySummary(ticked: number, total: number): { tone: 'good' | 'ok' | 'muted'; text: string } {
  if (total > 0 && ticked >= total) return { tone: 'good', text: 'Eyes open. That’s how good long-term investors buy.' };
  if (ticked === 0) return { tone: 'muted', text: 'Optional — but these are the three spots where beginners most often slip.' };
  const left = total - ticked;
  return { tone: 'ok', text: `${left} to go. Not sure? “Not sure yet — keep researching” is a fine answer too.` };
}
