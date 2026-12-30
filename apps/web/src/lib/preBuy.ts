import type { BuyAnswer, BuyAnswers, Report } from '@hb/shared';
import { shortIdea } from './thesis.ts';

/**
 * "Before you add" — three honest questions in the Add sheet, one at a time, so a beginner buys with the bear case and
 * their own sell rules in view. Never blocks the button. The answers stay with the stock: in its file, and in the sell
 * check on the day you think about selling it.
 */

export type PreBuyId = keyof BuyAnswers;
const IDS: readonly PreBuyId[] = ['explain', 'risks', 'hold'];

export interface PreBuyCheck {
  id: PreBuyId;
  question: string;
  /** The question once it's answered and folded to one line. */
  short: string;
  /** Why it matters, one line. */
  detail: string;
  /** What to call "not sure" here. */
  unsure: string;
  /** Points from the research shown under the question. */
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
      question: `Could you explain to a friend what ${report.name} does?`,
      short: 'Can explain what it does',
      detail: 'If you can’t say how it makes money, you won’t notice when that stops.',
      unsure: 'Not sure',
      points: [],
    },
    {
      id: 'risks',
      question: 'Have you read why it could fail?',
      short: 'Read why it could fail',
      detail: 'Every pick has reasons it might not work. These are the main ones here.',
      unsure: 'Not yet',
      points: [
        ...(bear.length ? [{ label: 'Why it could fail', items: bear }] : []),
        ...(open.length ? [{ label: 'Still unproven', items: open }] : []),
      ],
    },
    {
      id: 'hold',
      question: 'Would you keep it if the price halved?',
      short: 'Would keep it if the price halved',
      detail: 'Many 100-baggers fell by half or more on the way up. A lower price alone isn’t a reason to sell.',
      unsure: 'Not sure',
      points: sell.length ? [{ label: 'What should make you rethink instead', items: sell }] : [],
    },
  ];
}

/** The question to show: the first one without an answer. Null once all are answered. */
export function nextQuestion(answers: BuyAnswers): PreBuyId | null {
  return IDS.find((id) => !answers[id]) ?? null;
}

/** One calm line under the questions. */
export function preBuySummary(answers: BuyAnswers): { tone: 'good' | 'ok' | 'muted'; text: string } {
  const given = IDS.filter((id) => answers[id]);
  const unsure = given.filter((id) => answers[id] === 'unsure').length;
  if (!given.length) return { tone: 'muted', text: 'Optional. Your answers are saved with the stock, for the day you think about selling it.' };
  if (unsure) return { tone: 'ok', text: `Unsure about ${unsure === 1 ? 'one' : unsure === 2 ? 'two' : 'all three'}. You can still add it, or settle that first: nothing here is urgent.` };
  if (given.length < IDS.length) return { tone: 'muted', text: `${IDS.length - given.length} to go, if you like.` };
  return { tone: 'good', text: 'Three times yes. Your answers are saved with the stock when you add it.' };
}

/** Saved or drafted answers, read defensively. Undefined when there are none. */
export function readBefore(raw: unknown): BuyAnswers | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const kept = IDS.flatMap((id): [PreBuyId, BuyAnswer][] => (r[id] === 'yes' || r[id] === 'unsure' ? [[id, r[id]]] : []));
  return kept.length ? Object.fromEntries(kept) : undefined;
}

/** To spread into what's saved: the answers, or nothing at all (Firestore refuses undefined). */
export function withBefore(raw: unknown): { before?: BuyAnswers } {
  const before = readBefore(raw);
  return before ? { before } : {};
}

const SAID: Record<PreBuyId, Record<BuyAnswer, string>> = {
  explain: { yes: 'could explain what it does', unsure: 'weren’t sure you could explain what it does' },
  risks: { yes: 'had read why it could fail', unsure: 'hadn’t read why it could fail yet' },
  hold: { yes: 'would keep it if the price halved', unsure: 'weren’t sure you’d keep it if the price halved' },
};

/** "When you added it, you said you could explain what it does and would keep it if the price halved." Null without answers. */
export function beforeLine(raw: unknown): string | null {
  const b = readBefore(raw);
  if (!b) return null;
  const parts = IDS.flatMap((id) => (b[id] ? [SAID[id][b[id]]] : []));
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
  return `When you added it, you said you ${list}.`;
}

/** The same words on the day the price dropped a lot: only what you said about that. Null if you didn't say. */
export function heldPromise(raw: unknown): string | null {
  const hold = readBefore(raw)?.hold;
  if (!hold) return null;
  return hold === 'yes'
    ? 'When you added it, you said you’d keep it if the price halved. You decided that on a calm day.'
    : 'When you added it, you weren’t sure you’d keep it if the price halved. So this feeling is no surprise: check the story, not the price.';
}

/** What you had filled in on the Add sheet before leaving it (to read a risk, say). Gone once added, or after a day. */
export interface AddDraft { answers: BuyAnswers; note: string }
export const ADD_DRAFT_TTL = 864e5;
export const addDraftKey = (reportId: string) => `hb.add.${reportId}`;

export function readAddDraft(raw: string | null, now = Date.now()): AddDraft {
  const empty: AddDraft = { answers: {}, note: '' };
  if (!raw) return empty;
  try {
    const d = JSON.parse(raw) as { answers?: unknown; note?: unknown; at?: unknown } | null;
    if (typeof d?.at !== 'number' || !(now - d.at < ADD_DRAFT_TTL)) return empty;
    return { answers: readBefore(d.answers) ?? {}, note: typeof d.note === 'string' ? d.note.slice(0, 2000) : '' };
  } catch {
    return empty;
  }
}
