import { DEFAULT_RESEARCH_SETTINGS, type Report, type ResearchSettings } from '@hb/shared';
import { demoHistory, demoPortfolio, demoReport, demoTide } from './demoData.ts';
import type { CourseProgress } from '../lib/course.ts';
import type { Api, PortfolioItem } from './types.ts';

/** In-memory backend so the app is explorable before a server is connected. */
const state = {
  report: structuredClone(demoReport) as Report,
  history: structuredClone(demoHistory),
  portfolio: structuredClone(demoPortfolio) as PortfolioItem[],
  focus: null as null | { reportId: string; ticker: string; day: number },
  settings: { ...DEFAULT_RESEARCH_SETTINGS } as ResearchSettings,
  course: {} as CourseProgress,
};

const wait = <T>(v: T, ms = 220) => new Promise<T>((r) => setTimeout(() => r(v), ms));

export const demoApi: Api = {
  today: () => wait({
    report: state.report,
    deepDives: state.focus ? [state.report] : [],
    portfolioCount: state.portfolio.length,
  }),
  reports: () => wait(state.history),
  report: (id) =>
    id === state.report.id ? wait(state.report)
    : id === demoTide.id ? wait(demoTide)
    : Promise.reject(new Error('Demo: only NWND and TIDE have full research')),
  async decide(id, d) {
    const r = state.report;
    if (id !== r.id) return;
    const summary = state.history.find((h) => h.id === id);
    if (d.action === 'keep-researching') {
      r.status = 'researching';
      state.focus = { reportId: id, ticker: r.ticker, day: r.chapters.length + 1 };
    } else if (d.action === 'add') {
      if (d.replaceSlot) state.portfolio = state.portfolio.filter((p) => p.slot !== d.replaceSlot);
      const used = new Set(state.portfolio.map((p) => p.slot));
      const slot = d.replaceSlot ?? [...Array(10).keys()].map((i) => i + 1).find((n) => !used.has(n))!;
      state.portfolio.push({ slot, ticker: r.ticker, name: r.name, reportId: id, addedAt: new Date().toISOString(), note: d.note ?? '', fitScore: r.fitScore, oneLiner: r.oneLiner, sector: r.sector });
      state.portfolio.sort((a, b) => a.slot - b.slot);
      r.status = 'added';
      state.focus = null;
    } else {
      r.status = d.action === 'pass' ? 'passed' : 'watchlist';
      state.focus = null;
    }
    r.decisionNote = d.action === 'watchlist' || d.action === 'pass' ? d.note?.trim() || undefined : undefined;
    r.decidedAt = new Date().toISOString();
    if (summary) { summary.status = r.status; summary.decisionNote = r.decisionNote; summary.decidedAt = r.decidedAt; }
    await wait(null);
  },
  portfolio: () => wait(state.portfolio),
  async removeHolding(slot, note) {
    const h = state.portfolio.find((p) => p.slot === slot);
    state.portfolio = state.portfolio.filter((p) => p.slot !== slot);
    const summary = h && state.history.find((x) => x.id === h.reportId);
    if (summary) Object.assign(summary, { status: 'watchlist', decisionNote: note?.trim() || undefined, decidedAt: new Date().toISOString() });
    if (h && state.report.id === h.reportId) Object.assign(state.report, { status: 'watchlist', decisionNote: note?.trim() || undefined });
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
  courseProgress: () => wait({ ...state.course }),
  saveCourseProgress: async (p) => { state.course = { ...state.course, ...p }; await wait(null); },
};
