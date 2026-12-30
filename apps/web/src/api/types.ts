import type { CourseProgress } from '../lib/course.ts';
import type { MoneyPlan } from '../lib/moneyPlan.ts';
import type { PracticeProgress } from '../lib/practice.ts';
import type { WordsProgress } from '../lib/wordsLog.ts';
import type { LookBackLog } from '../lib/lookBack.ts';
import type { TraitFacts } from '../lib/findTraits.ts';
import type { Talk } from '../lib/talks.ts';
import type { LookFor } from '../lib/lookFor.ts';
import type { SwapReason } from '../lib/swap.ts';
import type { BuyAnswers, DigQuestion, Holding, MorningChoice, Report, ReportStatus, ResearchSettings, SoldRecord, StoryCheck, TipRequest, TipSourceId } from '@hb/shared';

export interface ReportSummary {
  id: string;
  createdAt: string;
  ticker: string;
  name: string;
  oneLiner: string;
  fitScore: number;
  status: ReportStatus;
  days: number;
  /** False: research you can read but that wasn't picked for you (before you joined, or for other filters). Missing: yours. */
  yours?: boolean;
  /** Your reason for watching or passing, if you wrote one. */
  decisionNote?: string;
  /** When you made your call (watchlist / pass / add), if you have. */
  decidedAt?: string;
  /** Set when you sold it out of your 10. */
  sold?: SoldRecord;
  /** Earlier times you owned it and sold, before buying it back. Oldest first. */
  earlier?: SoldRecord[];
  /** What "Find by what matters to you" reads: checklist statuses, section grades, where it trades. */
  facts?: TraitFacts;
  /** The research's growth and price estimate, for "how far do the others get?". */
  twinEngines?: Report['twinEngines'];
}

/** A holding plus what its research says (score, one-liner, sector — read from the report, not stored). */
export type PortfolioItem = Holding & {
  fitScore: number | null; oneLiner: string; sector: string;
  /** The growth estimate from its research, read with it (never saved on the holding). */
  twinEngines?: Report['twinEngines'] | null;
};

export interface TodayData {
  /** Today's new pick (shared by everyone). */
  report: Report | null;
  /** Stocks this user asked Claude to keep researching, plus any with a new deep dive in the latest research. */
  deepDives: Report[];
  portfolioCount: number;
  /** The day this research is from (YYYY-MM-DD), which can be earlier than today. Null: no research yet. */
  date: string | null;
  /** Which of `deepDives` got a new deep dive that day (still listed after you decide on them). */
  diveIds: string[];
}

export type Decision =
  /** replace: the holding that leaves for it — it goes to your watchlist as sold, with its history. before: your "Before you add" answers. */
  | { action: 'add'; replace?: { slot: number; reportId: string; reason?: SwapReason }; note?: string; before?: BuyAnswers }
  /** question: what you're unsure about — the next deep dive digs into it (none = Claude chooses). */
  | { action: 'keep-researching'; question?: DigQuestion }
  | { action: 'watchlist'; note?: string }
  | { action: 'pass'; note?: string };

/** Everything the UI needs; implemented by Firestore and by the demo. */
export interface Api {
  today(): Promise<TodayData>;
  reports(): Promise<ReportSummary[]>;
  report(id: string): Promise<Report>;
  decide(id: string, d: Decision): Promise<void>;
  portfolio(): Promise<PortfolioItem[]>;
  /**
   * Take a holding out of your 10; it goes to your watchlist, with `note` (why you sold) kept as your reason.
   * `reason` (a sell-check reason id) marks it as sold — except "mistake", which is just a removal.
   */
  removeHolding(slot: number, opts?: { note?: string; reason?: string }): Promise<void>;
  /** Remember that you went through the sell check for a holding and kept it. */
  recordKept(slot: number, reason: string, opts?: { part?: boolean }): Promise<void>;
  /** Rewrite "why I bought it" for a holding (your own thesis). */
  updateHoldingNote(slot: number, note: string): Promise<void>;
  /** Save an "is the story still true?" check-up for a holding (replaces the previous one). */
  saveStoryCheck(slot: number, check: StoryCheck): Promise<void>;
  settings(): Promise<ResearchSettings>;
  saveSettings(s: ResearchSettings): Promise<void>;
  savePushSubscription(sub: PushSubscriptionJSON): Promise<void>;
  /** Forget this device so the 9:00 notification stops coming to it. */
  removePushSubscription(endpoint: string): Promise<void>;
  testPush(): Promise<void>;
  /** What the 9:00 note may tell you about (everything / only what's yours / a weekly summary). Account-wide. */
  morningChoice(): Promise<MorningChoice>;
  saveMorningChoice(c: MorningChoice): Promise<void>;
  /** Lessons of "The 100-bagger course" finished on any device signed in to this account. */
  courseProgress(): Promise<CourseProgress>;
  /** Add finished lessons to the account (never removes any). */
  saveCourseProgress(p: CourseProgress): Promise<void>;
  /** "Your money plan" as saved in the account (raw: read it with `readPlan`), or null if there is none. */
  moneyPlan(): Promise<unknown>;
  /** Replace the account's money plan (a plan is saved whole). */
  saveMoneyPlan(plan: MoneyPlan): Promise<void>;
  /** "Practice with real research" progress as saved in the account (raw: read it with `cleanPractice`), or null. */
  practiceProgress(): Promise<unknown>;
  /** Replace the account's practice progress (already merged with this device's). */
  savePracticeProgress(p: PracticeProgress): Promise<void>;
  /** "Money words" you looked up / know, as saved in the account (raw: read it with `cleanWords`), or null. */
  wordsProgress(): Promise<unknown>;
  /** Replace the account's words (already merged with this device's). */
  saveWordsProgress(p: WordsProgress): Promise<void>;
  /** Companies you asked Claude to look into ("Heard about a stock?"), newest first, with answers once they come. */
  tips(): Promise<TipRequest[]>;
  /** Ask Claude to research a company you heard about; the next daily run answers. Asking again starts over. */
  askTip(t: { query: string; source?: TipSourceId; hooks?: string[] }): Promise<void>;
  /** You opened Claude's answer to this tip (first time only) — Today stops showing it as new. */
  markTipSeen(key: string): Promise<void>;
  /** "Look back on your calls": your latest look-back at each stock (read it with `cleanLookBack`), or null. */
  lookBack(): Promise<unknown>;
  /** Save look-backs; merged with the account's copy (each stock keeps its newest review). */
  saveLookBack(log: LookBackLog): Promise<void>;
  /** "What you look for" on Find, as saved in the account (raw: read it with `cleanLookFor`), or null. */
  lookFor(): Promise<unknown>;
  /** Replace the account's "What you look for" (the newer copy, already chosen). */
  saveLookFor(v: LookFor): Promise<void>;
  /** "What they said": second opinions per report, as saved in the account (raw: read it with `cleanTalkBook`). */
  talks(): Promise<unknown>;
  /** You sent this stock to someone (`at`), so ask for their answer later; null stops asking. */
  setTalkAsked(reportId: string, ticker: string, at: string | null): Promise<void>;
  /** Save or change one answer (others are kept) and stop waiting for it. */
  saveTalk(reportId: string, ticker: string, talk: Talk): Promise<void>;
  removeTalk(reportId: string, talkId: string): Promise<void>;
}
