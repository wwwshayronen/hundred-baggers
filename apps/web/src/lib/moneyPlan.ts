/**
 * "Your money plan" — before any money goes in: are you ready, how much for your 10, and the rules you set yourself.
 * Pure: no storage or window access, so it can be tested. General education, never advice for one person.
 */

import { money } from './format.ts';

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
    question: 'Are you free of expensive debt?',
    hint: 'Credit cards, overdrafts, payday or store loans — anything over about 8% a year. No debt at all is a yes.',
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
    body: 'By your own answers: a cushion in place, no expensive debt, money that can wait, and the stomach for drops.',
  },
  'start-small': {
    tone: 'good',
    title: 'Ready — start small',
    body: 'By your own answers the basics are in place. Drops will happen, so many people begin with an amount they could see halved and still sleep.',
  },
  'not-yet': {
    tone: 'ok',
    title: 'A step or two first',
    body: 'That’s common — most money guides put these steps before investing. You can still make your plan now; it’ll be ready when you are.',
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
/** Below this, a tenth per stock is too small to buy (about $10). */
export const MIN_TOTAL = 100;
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
  /** Set when a "not yet" plan was looked at again without changes ("still working on it"). */
  checkedAt?: string;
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

export type AmountIssue = 'empty' | 'too-small' | 'too-big' | null;
export function amountIssue(total: number | null): AmountIssue {
  if (!total || total <= 0) return 'empty';
  if (total < MIN_TOTAL) return 'too-small';
  if (total > MAX_TOTAL) return 'too-big';
  return null;
}

/** The optional monthly top-up: blank is fine (none); anything typed must be readable and sensible. */
export type MonthlyIssue = 'unreadable' | 'too-big' | null;
export function monthlyIssue(raw: string): MonthlyIssue {
  if (!raw.trim()) return null;
  const n = parseAmount(raw);
  if (n === null) return 'unreadable';
  if (n > MAX_MONTHLY) return 'too-big';
  return null;
}

/** "$1K", "$5K", "$10K", "$25K" — one style for every quick amount. */
export const presetLabel = (n: number) => (n >= 1_000 && n % 1_000 === 0 ? `$${n / 1_000}K` : money(n, { compact: false }));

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
  return { each, halved: Math.round(each / 2), worstOne: each, oneHundredBagger: each * 100, wholeIf100: total - each + each * 100 };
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
  const savedAt = new Date(p.savedAt);
  if (Number.isNaN(savedAt.getTime())) return null;
  const plan = makePlan({ ready, total: p.total, monthly: typeof p.monthly === 'number' ? p.monthly : 0, rules }, savedAt);
  const checked = typeof p.checkedAt === 'string' ? new Date(p.checkedAt) : null;
  if (checked && !Number.isNaN(checked.getTime())) plan.checkedAt = checked.toISOString();
  return plan;
}

export const STEP_NAME: Record<PlanStep, string> = { ready: 'are you ready?', amount: 'how much', plan: 'your plan' };
export const PLAN_STEPS: readonly PlanStep[] = ['ready', 'amount', 'plan'];

/* ── M2: the plan where decisions happen ───────────────────────────────────────────────────────────── */

const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export interface AddPlanNote {
  /** 'none' = no plan yet: the line invites you to make one. */
  kind: 'none' | 'plan';
  tone: 'good' | 'ok' | 'none';
  title: string;
  body: string;
}

/**
 * The "how much?" line in the Add sheet. Adding only tracks the stock in the app, so the line never blocks:
 * it says what your own plan says, and — if you told the plan you weren't ready — reminds you, gently.
 */
export function addPlanNote(
  plan: Pick<MoneyPlan, 'total' | 'ready'> | null,
  ctx: { ticker: string; owned: number; replacing?: string | null },
): AddPlanNote {
  if (!plan) {
    return { kind: 'none', tone: 'none', title: 'How much to put in?', body: 'Make your money plan — are you ready, and how much per stock? · 2 min' };
  }
  const each = money(perStock(plan.total));
  const r = readiness(plan.ready);
  const title = ctx.replacing ? `Your plan: move about ${each} from ${ctx.replacing} to ${ctx.ticker}` : `Your plan: about ${each} in ${ctx.ticker}`;
  if (r.level === 'not-yet') {
    const first = r.todo.find((c) => c.id !== 'stomach') ?? r.todo[0]!;
    return {
      kind: 'plan', tone: 'ok', title,
      body: `Your plan says a step comes first: ${lowerFirst(first.todo.title)}. Adding here only tracks ${ctx.ticker} — buy when you’re ready.`,
    };
  }
  let body: string;
  if (ctx.replacing) {
    body = `Selling ${ctx.replacing} and putting the same amount into ${ctx.ticker} keeps your 10 about equal.`;
  } else {
    const after = Math.min(10, ctx.owned + 1);
    const left = planProgress(plan.total, after).setAsideLeft;
    body = `A tenth of your ${money(plan.total, { compact: false })}. Stock ${after} of 10${after < 10 ? ` · about ${money(left, { compact: false })} still set aside after this` : ' — your 10 is full'}.`;
  }
  if (r.level === 'start-small') body += ' You said drops would be hard — starting with less is fine.';
  return { kind: 'plan', tone: 'good', title, body };
}

/** How to buy, step "how much": your own number when you have a plan, the general rule when you don't. */
export function buyAmountCopy(plan: Pick<MoneyPlan, 'total'> | null): { title: string; detail: string } {
  if (!plan) {
    return {
      title: 'Put in about a tenth',
      detail: 'The 100-bagger way is 10 roughly equal bets. Use about a tenth of the money you’ve set aside for this — money you won’t need for 10+ years. Never borrowed money: small companies can fall 50% or more.',
    };
  }
  return {
    title: `Put in about ${money(perStock(plan.total))} — your plan`,
    detail: `Your money plan sets aside ${money(plan.total, { compact: false })} for 10 roughly equal bets, so about ${money(perStock(plan.total))} each. If the price means you can’t hit it exactly, round down. Never borrowed money: small companies can fall 50% or more.`,
  };
}

/** The Simulator's money inputs, taken from the plan. */
export function simFromPlan(plan: Pick<MoneyPlan, 'total' | 'monthly'>): { start: number; monthly: number } {
  return { start: plan.total, monthly: plan.monthly };
}

export function simMatchesPlan(inputs: { start: number; monthly: number }, plan: Pick<MoneyPlan, 'total' | 'monthly'> | null): boolean {
  return !!plan && inputs.start === plan.total && inputs.monthly === plan.monthly;
}

/**
 * Sell check, "I need the money": what you told your plan about your cushion and time horizon.
 * Never says what to do — it only puts your own earlier answers next to the moment.
 */
export function needMoneyNote(plan: Pick<MoneyPlan, 'ready' | 'savedAt'> | null): { tone: 'good' | 'ok'; text: string } | null {
  if (!plan) return null;
  const when = `In your money plan (${day(plan.savedAt)})`;
  const cushion = plan.ready.cushion;
  const soon = plan.ready.horizon && plan.ready.horizon !== 'yes';
  if (cushion === 'yes') {
    return {
      tone: 'good',
      text: `${when} you said you have a safety cushion for 3–6 months of costs. If this is the kind of need it’s for, using it first lets this stock keep working${soon ? ' — though you also said this money might be needed within 10 years' : ''}.`,
    };
  }
  if (!cushion) return null;
  return {
    tone: 'ok',
    text: `${when} you said your safety cushion wasn’t in place yet — that’s exactly how a need ends up landing on your stocks. Taking out only what you need, then building the cushion, keeps the rest of your 10 working.`,
  };
}

/* ── M3: the plan follows you ──────────────────────────────────────────────────────────────────────── */

/** "Not yet" plans get a gentle "ready now?" on Today after this many days. */
export const RECHECK_DAYS = 30;
const DAY_MS = 86_400_000;

/** When the plan last changed or was last looked at again — the later of the two decides which copy wins. */
export function planStamp(p: Pick<MoneyPlan, 'savedAt' | 'checkedAt'>): number {
  const saved = Date.parse(p.savedAt);
  const checked = p.checkedAt ? Date.parse(p.checkedAt) : NaN;
  return Math.max(Number.isFinite(saved) ? saved : 0, Number.isFinite(checked) ? checked : 0);
}

/** This device's plan and the account's as one: the one touched last wins, whole (a plan is one decision). */
export function newerPlan(a: MoneyPlan | null, b: MoneyPlan | null): MoneyPlan | null {
  if (!a) return b;
  if (!b) return a;
  return planStamp(b) > planStamp(a) ? b : a;
}

export function samePlan(a: MoneyPlan | null, b: MoneyPlan | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** "Still working on it": ask again in another RECHECK_DAYS, answers unchanged. */
export function markChecked(plan: MoneyPlan, now = new Date()): MoneyPlan {
  return { ...plan, checkedAt: now.toISOString() };
}

/** A "not yet" plan that hasn't been looked at again for RECHECK_DAYS. */
export function recheckDue(plan: MoneyPlan | null, now = Date.now()): boolean {
  if (!plan || readiness(plan.ready).level !== 'not-yet') return false;
  return now - planStamp(plan) >= RECHECK_DAYS * DAY_MS;
}

export type PlanNudge = 'make' | 'recheck' | null;

/**
 * The one money-plan card Today may show. Brand-new people get the first lesson instead; the "make a plan" invite
 * appears once they've started (a lesson done or a stock in their 10) and goes away for good on "Not now".
 */
export function planNudge(ctx: { plan: MoneyPlan | null; dismissed: boolean; owned: number; lessonsDone: number; now?: number }): PlanNudge {
  if (ctx.plan) return recheckDue(ctx.plan, ctx.now) ? 'recheck' : null;
  if (ctx.dismissed) return null;
  return ctx.owned > 0 || ctx.lessonsDone > 0 ? 'make' : null;
}

/** Copy for the "ready now?" card: when you made the plan and the steps you said came first. */
export function recheckCopy(plan: MoneyPlan): { when: string; steps: string[] } {
  const r = readiness(plan.ready);
  const steps = r.todo.filter((c) => c.id !== 'stomach').map((c) => c.todo.title);
  return { when: day(plan.savedAt), steps };
}
