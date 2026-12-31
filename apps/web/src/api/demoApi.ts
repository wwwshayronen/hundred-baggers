import { DEFAULT_MORNING_CHOICE, DEFAULT_RESEARCH_SETTINGS, DIG_ANGLES, type MorningChoice, chapterAngles, goalIndex, isDigAngle, tipKey, type Report, type ResearchSettings, type TipRequest } from '@hb/shared';
import { demoHistory, demoOldCalls, demoKora, demoKoraDive, demoMany, demoPile, demoPortfolio, demoQuil, demoReport, demoTide, demoLateTips, demoTips, nwndDives, nwndGoalDives } from './demoData.ts';
import type { CourseProgress } from '../lib/course.ts';
import type { MoneyPlan } from '../lib/moneyPlan.ts';
import type { PracticeProgress } from '../lib/practice.ts';
import type { WordsProgress } from '../lib/wordsLog.ts';
import type { Talk } from '../lib/talks.ts';
import type { LookFor } from '../lib/lookFor.ts';
import { cleanLookBack, mergeLookBack, type LookBackLog } from '../lib/lookBack.ts';
import { withBefore } from '../lib/preBuy.ts';
import { addKept, onBuyBack, soldRecord, type SellReason } from '../lib/sellCheck.ts';
import { SWAP_MOVED, swapNote } from '../lib/swap.ts';
import { NotFoundError } from '../lib/loadError.ts';
import type { Api, PortfolioItem } from './types.ts';

/** In-memory backend so the app is explorable before a server is connected. */
const state = {
  report: structuredClone(demoReport) as Report,
  /** Other undecided picks with full research. */
  others: [demoQuil, demoKora] as Report[],
  history: structuredClone(demoHistory),
  portfolio: structuredClone(demoPortfolio) as PortfolioItem[],
  settings: { ...DEFAULT_RESEARCH_SETTINGS } as ResearchSettings,
  course: {} as CourseProgress,
  plan: null as MoneyPlan | null,
  practice: null as PracticeProgress | null,
  words: null as WordsProgress | null,
  tips: demoTips(),
  lookBack: { reviews: {} } as LookBackLog,
  morning: DEFAULT_MORNING_CHOICE as MorningChoice,
  lookFor: null as LookFor | null,
  /** Reports whose deep dive is the newest research (after "skip to tomorrow"): a day with a dive has no new pick. */
  diveIds: [] as string[],
  talks: {} as Record<string, { ticker: string; askedAt?: string; talks: Record<string, Talk> }>,
};

/** Demo only, for tools/smoke.mjs: sessionStorage `hb.demo.pile` adds two more picks waiting on your call ("others": two that weren't picked for you; "many": a month of research). */
try {
  const pile = sessionStorage.getItem('hb.demo.pile');
  if (pile === 'many') state.history.push(...demoMany());
  else if (pile) {
    const { summaries, report } = demoPile(pile !== 'others');
    state.others.push(report);
    state.history.push(...summaries);
  }
  // `hb.demo.tips` = "late": two tips whose answers never came (one of them an update of an old answer).
  if (sessionStorage.getItem('hb.demo.tips') === 'late') state.tips = demoLateTips();
  // `hb.demo.calls` = "old": you passed on QUIL and sold KORA over a month ago.
  if (sessionStorage.getItem('hb.demo.calls') === 'old') {
    const { passed, sold } = demoOldCalls();
    state.others = [{ ...structuredClone(demoQuil), ...passed }, { ...structuredClone(demoKora), ...sold }];
    for (const [id, call] of [[demoQuil.id, passed], [demoKora.id, sold]] as const) {
      const { status, decidedAt, decisionNote, sold: sale } = call;
      Object.assign(state.history.find((h) => h.id === id)!, { status, decidedAt, decisionNote, sold: sale });
    }
  }
  // `hb.demo.pick` = "pounds": today's pick reports in pounds; "pounds-dive": and Claude has just dug deeper into it.
  const pick = sessionStorage.getItem('hb.demo.pick');
  if (pick?.startsWith('pounds')) {
    state.others = state.others.filter((r) => r.id !== demoKora.id);
    state.report = pick === 'pounds-dive' ? demoKoraDive() : { ...structuredClone(demoKora), status: 'new', decidedAt: undefined, decisionNote: undefined };
    if (pick === 'pounds-dive') state.diveIds = [demoKora.id];
  }
} catch { /* no session storage: just the normal demo */ }

/** Every company with full research here. TIDE starts in your 10; sell it and you can buy it back. */
const fullReports = () => [state.report, ...state.others, demoTide];
const pickById = (id: string) => fullReports().find((r) => r.id === id);

/** A holding leaves your 10 (sold or swapped out) for the watchlist, with its history. */
function takeOut(slot: number, note?: string, reason?: string, swappedFor?: string) {
  const h = state.portfolio.find((p) => p.slot === slot);
  if (!h) return;
  state.portfolio = state.portfolio.filter((p) => p.slot !== slot);
  const call = {
    status: 'watchlist' as const, decisionNote: note?.trim() || undefined, decidedAt: new Date().toISOString(),
    sold: reason ? soldRecord(reason as SellReason, h, { why: note, swappedFor }) ?? undefined : undefined,
  };
  const summary = state.history.find((x) => x.id === h.reportId);
  // Demo holdings without their own research still show up in History once sold.
  if (summary) Object.assign(summary, call);
  else state.history.unshift({ id: h.reportId, createdAt: h.addedAt, ticker: h.ticker, name: h.name, oneLiner: h.oneLiner, fitScore: h.fitScore ?? 5, days: 1, ...call });
  const full = pickById(h.reportId);
  if (full) Object.assign(full, call);
}

/** Demo only, for tools/smoke.mjs: sessionStorage `hb.demo.slow` = "tips" makes your tips load late. */
let slowTips = false;
try { slowTips = sessionStorage.getItem('hb.demo.slow') === 'tips'; } catch { /* no session storage */ }
const wait = <T>(v: T, ms = 220) => new Promise<T>((r) => setTimeout(() => r(v), ms));

const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Demo only, for tools/smoke.mjs: sessionStorage `hb.demo.day` = "quiet" (nothing new since yesterday) or "new" (a new account). */
function demoDay(): string | null {
  try { return sessionStorage.getItem('hb.demo.day'); } catch { return null; }
}

/**
 * Demo only: pretend tomorrow's research answered your waiting tips. The demo never looks a company up, so the
 * answer says so plainly instead of inventing facts about a name you typed. How many it answered.
 */
export function demoAnswerTips(): number {
  const now = new Date();
  let n = 0;
  state.tips = state.tips.map((t) => {
    if (t.answer) return t;
    n++;
    return {
      ...t,
      answeredAt: now.toISOString(),
      answer: {
        verdict: 'not-found', date: localDay(now),
        answer: `This is the demo, so Claude didn’t really look into ${t.query}. In the app, the next daily research answers with full research or a short, plain reason why not.`,
      },
    };
  });
  return n;
}

/**
 * Demo only: pretend tomorrow's research ran — the stock you're researching gets its next deep dive, aimed at
 * your question (or the first angle not covered yet), the same way the daily run answers it. True if one was added.
 */
export function demoAnswerTomorrow(id: string): boolean {
  const r = state.report;
  if (id !== r.id || r.status !== 'researching') return false;
  const seen = new Set(r.chapters.flatMap(chapterAngles));
  const goal = goalIndex(r.question);
  const angle = isDigAngle(r.question) ? r.question : DIG_ANGLES.find((a) => !seen.has(a)) ?? 'news';
  const dive = (goal !== undefined ? nwndGoalDives[goal] : undefined) ?? nwndDives[angle];
  const now = new Date();
  r.chapters = [...r.chapters, { ...dive, day: r.chapters.length + 1, date: localDay(now), addedAt: now.toISOString() }];
  r.fitScore = Math.round(Math.min(10, Math.max(0, r.fitScore + dive.scoreChange)) * 10) / 10;
  state.diveIds = [id];
  const summary = state.history.find((h) => h.id === id);
  if (summary) { summary.fitScore = r.fitScore; summary.days = r.chapters.length; }
  return true;
}

export const demoApi: Api = {
  today: () => {
    const day = demoDay();
    if (day === 'new') return wait({ report: null, deepDives: [], portfolioCount: 0, date: null, diveIds: [] });
    const diveIds = state.diveIds;
    return wait({
      report: diveIds.length ? null : state.report,
      deepDives: fullReports().filter((r) => r.status === 'researching' || diveIds.includes(r.id)),
      portfolioCount: state.portfolio.length,
      date: localDay(new Date(Date.now() - (day === 'quiet' ? 864e5 : 0))),
      diveIds,
    });
  },
  reports: () => wait(demoDay() === 'new' ? [] : state.history),
  report: (id) =>
    pickById(id) ? wait(pickById(id)!)
    : Promise.reject(new NotFoundError('In the demo, only NWND, TIDE, QUIL and KORA have full research')),
  async decide(id, d) {
    const summary = state.history.find((h) => h.id === id);
    const r = pickById(id);
    if (!r) {
      // No full research in the demo: watching or passing still works.
      if (summary && (d.action === 'watchlist' || d.action === 'pass')) {
        Object.assign(summary, { status: d.action === 'pass' ? 'passed' : 'watchlist', decisionNote: d.note?.trim() || undefined, decidedAt: new Date().toISOString() });
      }
      return wait(undefined);
    }
    if (d.action === 'keep-researching') {
      r.status = 'researching';
      r.question = d.question;
    } else if (d.action === 'add') {
      if (d.replace) {
        const { slot: from, reportId, reason } = d.replace;
        if (state.portfolio.find((p) => p.slot === from)?.reportId !== reportId) throw new Error(SWAP_MOVED);
        const why = swapNote(r.ticker, reason ?? null);
        takeOut(from, why, reason ?? 'better-idea', r.ticker);
      }
      const used = new Set(state.portfolio.map((p) => p.slot));
      const slot = d.replace?.slot ?? [...Array(10).keys()].map((i) => i + 1).find((n) => !used.has(n))!;
      state.portfolio.push({ slot, ticker: r.ticker, name: r.name, reportId: id, addedAt: new Date().toISOString(), note: d.note ?? '', ...withBefore(d.before), fitScore: r.fitScore, oneLiner: r.oneLiner, sector: r.sector, twinEngines: r.twinEngines });
      state.portfolio.sort((a, b) => a.slot - b.slot);
      r.status = 'added';
      Object.assign(r, onBuyBack(r));
    } else {
      r.status = d.action === 'pass' ? 'passed' : 'watchlist';
    }
    if (d.action !== 'keep-researching') r.question = undefined;
    r.decisionNote = d.action === 'watchlist' || d.action === 'pass' ? d.note?.trim() || undefined : undefined;
    r.decidedAt = new Date().toISOString();
    if (summary) { summary.status = r.status; summary.decisionNote = r.decisionNote; summary.decidedAt = r.decidedAt; summary.sold = r.sold; summary.earlier = r.earlier; }
    await wait(null);
  },
  portfolio: () => wait(demoDay() === 'new' ? [] : state.portfolio),
  async removeHolding(slot, opts) {
    takeOut(slot, opts?.note, opts?.reason);
    await wait(null);
  },
  async recordKept(slot, reason, opts) {
    const m = { at: new Date().toISOString(), reason, ...(opts?.part ? { part: true } : {}) };
    state.portfolio = state.portfolio.map((p) => (p.slot === slot ? { ...p, kept: addKept(p.kept, m) } : p));
    await wait(null);
  },
  async updateHoldingNote(slot, note) {
    state.portfolio = state.portfolio.map((p) => (p.slot === slot ? { ...p, note } : p));
    await wait(null);
  },
  async saveStoryCheck(slot, storyCheck) {
    state.portfolio = state.portfolio.map((p) => (p.slot === slot ? { ...p, storyCheck } : p));
    await wait(null);
  },
  settings: () => wait(state.settings),
  saveSettings: async (s) => { state.settings = s; await wait(null); },
  savePushSubscription: () => wait(undefined),
  removePushSubscription: () => wait(undefined),
  testPush: () => wait(undefined),
  morningChoice: () => wait(state.morning),
  saveMorningChoice: async (c) => { state.morning = c; await wait(null); },
  courseProgress: () => wait({ ...state.course }),
  saveCourseProgress: async (p) => { state.course = { ...state.course, ...p }; await wait(null); },
  // The demo keeps its plan on the device (separately from yours); this is here so the Api is complete.
  moneyPlan: () => wait(state.plan),
  saveMoneyPlan: async (p) => { state.plan = p; await wait(null); },
  // Practice progress isn't synced in the demo (it stays on the device); here so the Api is complete.
  practiceProgress: () => wait(state.practice),
  savePracticeProgress: async (p) => { state.practice = p; await wait(null); },
  // Looked-up words aren't synced in the demo either (they stay on the device).
  wordsProgress: () => wait(state.words),
  saveWordsProgress: async (p) => { state.words = p; await wait(null); },
  lookFor: () => wait(state.lookFor),
  saveLookFor: async (v) => { state.lookFor = v; await wait(null); },
  talks: () => wait(structuredClone(state.talks)),
  async setTalkAsked(id, ticker, at) {
    state.talks[id] = { talks: {}, ...state.talks[id], ticker, askedAt: at ?? undefined };
    await wait(null, 60);
  },
  async saveTalk(id, ticker, talk) {
    state.talks[id] = { ticker, talks: { ...state.talks[id]?.talks, [talk.id]: talk } };
    await wait(null, 120);
  },
  async removeTalk(id, talkId) {
    delete state.talks[id]?.talks[talkId];
    await wait(null, 60);
  },
  tips: () => wait(state.tips.map((t) => ({ ...t })), slowTips ? 1500 : undefined),
  async askTip({ query, source, hooks }) {
    const key = tipKey(query);
    if (!key) throw new Error('Type a company name or ticker');
    const before = state.tips.find((t) => t.key === key);
    const previous = before?.answer ?? before?.previous;
    const tip: TipRequest = { key, query: query.trim().slice(0, 40), source, hooks: hooks ?? [], askedAt: new Date().toISOString(), ...(previous ? { previous } : {}) };
    state.tips = [tip, ...state.tips.filter((t) => t.key !== key)];
    await wait(null);
  },
  async markTipSeen(key) {
    const at = new Date().toISOString();
    state.tips = state.tips.map((t) => (t.key === key && t.answer && !t.seenAt ? { ...t, seenAt: at } : t));
    await wait(null, 60);
  },
  lookBack: () => wait(structuredClone(state.lookBack)),
  async saveLookBack(log) {
    state.lookBack = mergeLookBack(state.lookBack, cleanLookBack(log));
    await wait(null, 120);
  },
};
