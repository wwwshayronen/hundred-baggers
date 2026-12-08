/**
 * "Your money plan" — before any money goes in: are you ready, how much for your 10, and the rules you set yourself.
 * Pure: no storage or window access, so it can be tested. General education, never advice for one person.
 */

export type ReadyId = 'cushion' | 'debt' | 'horizon' | 'stomach';
export type ReadyAnswer = 'yes' | 'no' | 'unsure';
export type RuleId = 'explain' | 'no-panic' | 'story' | 'equal' | 'no-borrow';
export type PlanStep = 'ready' | 'amount' | 'plan';

export interface ReadyCheck {
  id: ReadyId;
  question: string;
  hint: string;
  /** Shown when the answer isn't "yes". */
  todo: { title: string; body: string };
}

export const READY_CHECKS: readonly ReadyCheck[] = [
  {
    id: 'cushion',
    question: 'Do you have a safety cushion?',
    hint: 'Savings for 3–6 months of living costs, kept apart from this money',
    todo: {
      title: 'Build a safety cushion first',
      body: 'If the car breaks or a job ends, you’d have to sell — maybe in the middle of a drop. Most money guides put 3–6 months of costs in plain savings before investing.',
    },
  },
  {
    id: 'debt',
    question: 'Is any expensive debt paid off?',
    hint: 'Credit cards, overdrafts, payday or store loans — anything costing more than about 8% a year',
    todo: {
      title: 'Pay off expensive debt first',
      body: 'Clearing a card that charges 20% a year is a sure 20% “return”. No stock can promise that — and small stocks can fall while the interest keeps growing.',
    },
  },
  {
    id: 'horizon',
    question: 'Can this money stay put for 10 years or more?',
    hint: 'Not money for a home, a wedding, school fees or anything in the next few years',
    todo: {
      title: 'Keep money you need soon somewhere steadier',
      body: 'Small companies can take years to climb back from a fall. Only money you won’t need for 10+ years gives a 100-bagger the time it needs.',
    },
  },
  {
    id: 'stomach',
    question: 'Could you watch it fall by half — and not sell?',
    hint: 'Small stocks often do, even the ones that end up winning big',
    todo: {
      title: 'Start smaller than you think',
      body: 'Pick an amount you could see cut in half without losing sleep or selling. You can always add more later, once you’ve lived through a drop.',
    },
  },
];

export const READY_ANSWERS: readonly { id: ReadyAnswer; label: string }[] = [
  { id: 'yes', label: 'Yes' },
  { id: 'no', label: 'Not yet' },
  { id: 'unsure', label: 'Not sure' },
];

export type Readiness = 'ready' | 'start-small' | 'not-yet' | 'unanswered';

/** The first three checks are about your money's safety; the last one only changes how big to start. */
export function readiness(answers: Partial<Record<ReadyId, ReadyAnswer>>): { level: Readiness; todo: ReadyCheck[] } {
  if (READY_CHECKS.some((c) => !answers[c.id])) return { level: 'unanswered', todo: [] };
  const todo = READY_CHECKS.filter((c) => answers[c.id] !== 'yes');
  if (todo.some((c) => c.id !== 'stomach')) return { level: 'not-yet', todo };
  return { level: todo.length ? 'start-small' : 'ready', todo };
}

export const READINESS_COPY: Record<Exclude<Readiness, 'unanswered'>, { tone: 'good' | 'ok' | 'bad'; title: string; body: string }> = {
  ready: {
    tone: 'good',
    title: 'You’re in a good place to start',
    body: 'Cushion in place, no expensive debt, money that can wait, and the stomach for drops. Now: how much?',
  },
  'start-small': {
    tone: 'good',
    title: 'Ready — start small',
    body: 'The basics are in place. Drops will happen, so begin with an amount you could see halved and still sleep.',
  },
  'not-yet': {
    tone: 'ok',
    title: 'A step or two first',
    body: 'That’s common, and it’s the smart order. You can still make your plan now — it’ll be ready when you are.',
  },
};

export const RULES: readonly { id: RuleId; label: string }[] = [
  { id: 'explain', label: 'I only buy a stock I can explain in one sentence' },
  { id: 'no-panic', label: 'A falling price alone is not a reason to sell' },
  { id: 'story', label: 'I check the story every few months, not the price every day' },
  { id: 'equal', label: 'I keep the 10 about the same size' },
  { id: 'no-borrow', label: 'I never invest borrowed money' },
];

export const DEFAULT_RULES: readonly RuleId[] = ['explain', 'no-panic', 'no-borrow'];

export const AMOUNT_PRESETS: readonly number[] = [1_000, 5_000, 10_000, 25_000];
export const MAX_TOTAL = 10_000_000;
export const MAX_MONTHLY = 100_000;

export interface MoneyPlan {
  v: 1;
  ready: Partial<Record<ReadyId, ReadyAnswer>>;
  /** Money set aside for all 10 stocks together. */
  total: number;
  /** Optional: added every month (0 = none). */
  monthly: number;
  rules: RuleId[];
  savedAt: string;
}

/** "12,500" / "$12.5k" / "12 500" → 12500; anything unreadable → null. */
export function parseAmount(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(/[$,\s_]/g, '');
  if (!s) return null;
  const m = /^(\d+(?:\.\d+)?)(k|m)?$/.exec(s);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export type AmountIssue = 'empty' | 'too-big' | null;
export function amountIssue(total: number | null): AmountIssue {
  if (!total || total <= 0) return 'empty';
  if (total > MAX_TOTAL) return 'too-big';
  return null;
}

/** About a tenth each, rounded to something a person would actually type at a broker. */
export function perStock(total: number): number {
  const raw = total / 10;
  if (raw < 100) return Math.round(raw);
  if (raw < 1_000) return Math.round(raw / 10) * 10;
  return Math.round(raw / 50) * 50;
}

/** Fees can eat small buys: below this per stock, mention fractional shares / no-commission brokers. */
export const SMALL_BUY = 100;

/** With a monthly top-up and nothing else, about how many months until there's enough for one more stock. */
export function monthsPerStock(total: number, monthly: number): number | null {
  if (monthly <= 0 || total <= 0) return null;
  return Math.max(1, Math.ceil(perStock(total) / monthly));
}

/** The honest math of one slot: what one stock can lose, and what one 100-bagger would be worth. */
export function slotMath(total: number) {
  const each = perStock(total);
  return { each, worstOne: each, oneHundredBagger: each * 100, wholeIf100: total - each + each * 100 };
}

/** Owned stocks already "use" part of the plan (each about one share of it). */
export function planProgress(total: number, owned: number) {
  const slots = Math.max(0, Math.min(10, owned));
  return { owned: slots, open: 10 - slots, setAsideLeft: Math.max(0, total - perStock(total) * slots) };
}

export function pacingLine(total: number, monthly: number): string {
  const m = monthsPerStock(total, monthly);
  if (m === null) return 'No need to fill all 10 at once — add one when a pick truly convinces you.';
  if (m === 1) return 'Your monthly top-up covers about one new stock a month — still, add one only when a pick truly convinces you.';
  return `At ${fmt(monthly)} a month, you’d have enough for one more stock about every ${m} months — no rush to fill all 10.`;
}

const fmt = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

export function makePlan(input: { ready: MoneyPlan['ready']; total: number; monthly: number; rules: RuleId[] }, now = new Date()): MoneyPlan {
  return {
    v: 1,
    ready: { ...input.ready },
    total: Math.min(MAX_TOTAL, Math.max(0, Math.round(input.total))),
    monthly: Math.min(MAX_MONTHLY, Math.max(0, Math.round(input.monthly))),
    rules: RULES.map((r) => r.id).filter((id) => input.rules.includes(id)),
    savedAt: now.toISOString(),
  };
}

const READY_IDS = new Set(READY_CHECKS.map((c) => c.id));
const ANSWER_IDS = new Set(READY_ANSWERS.map((a) => a.id));
const RULE_IDS = new Set(RULES.map((r) => r.id));

/** Read a saved plan defensively (old versions, hand-edited storage, another device). */
export function readPlan(raw: unknown): MoneyPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  if (p.v !== 1 || typeof p.total !== 'number' || !(p.total > 0) || typeof p.savedAt !== 'string') return null;
  const ready: MoneyPlan['ready'] = {};
  if (p.ready && typeof p.ready === 'object') {
    for (const [k, v] of Object.entries(p.ready as Record<string, unknown>)) {
      if (READY_IDS.has(k as ReadyId) && ANSWER_IDS.has(v as ReadyAnswer)) ready[k as ReadyId] = v as ReadyAnswer;
    }
  }
  const rules = Array.isArray(p.rules) ? (p.rules.filter((r) => RULE_IDS.has(r as RuleId)) as RuleId[]) : [];
  return makePlan({ ready, total: p.total, monthly: typeof p.monthly === 'number' ? p.monthly : 0, rules }, new Date(p.savedAt));
}

export const STEP_NAME: Record<PlanStep, string> = { ready: 'are you ready?', amount: 'how much', plan: 'your plan' };
export const PLAN_STEPS: readonly PlanStep[] = ['ready', 'amount', 'plan'];
