import { useSyncExternalStore } from 'react';
import { storage } from './storage.ts';

/**
 * "The 100-bagger course": short lessons that teach a beginner the handful of ideas
 * the research is built on, each ending with one check question and a link to try
 * the idea on a real screen of the app. Plain words, honest about risk, never advice.
 */

/** A small picture made of numbers: "$100 → $10,000", "10× × 2× = 20×", "25% vs 8%". */
export interface LessonFigure {
  items: { value: string; label: string; tone?: 'good' | 'bad' | 'muted' }[];
  /** Symbols between items (one fewer than items), e.g. ['×', '='] or ['vs']. */
  ops: string[];
  caption?: string;
}

export interface LessonPage {
  title: string;
  body: string;
  figure?: LessonFigure;
  /** Short supporting points shown as a checklist. */
  points?: string[];
  /** A word from "Investing words" to open for more (#/learn/<term>). */
  term?: string;
}

export interface LessonOption {
  text: string;
  correct?: boolean;
  /** Why this answer is right or not — shown after choosing it. */
  why: string;
}

export interface Lesson {
  id: string;
  title: string;
  /** One line under the title in the course list. */
  summary: string;
  minutes: number;
  pages: LessonPage[];
  check: { prompt: string; options: LessonOption[] };
  /** The one thing to remember, shown when the lesson is done. */
  takeaway: string;
  /** Where to see the idea on a real company in the app. */
  tryIt: { label: string; hint: string; to: 'today' | 'simulate' | 'portfolio' | 'history' };
}

export const LESSONS: Lesson[] = [
  {
    id: 'what-is-a-100-bagger',
    title: 'What makes a 100-bagger',
    summary: 'Why small companies, and why it takes years',
    minutes: 2,
    pages: [
      {
        title: '$100 becomes $10,000',
        body: 'A 100-bagger is a stock that ends up worth 100 times what you paid for it. They are rare — but they are not lottery tickets. Most of them share the same few traits.',
        figure: { items: [{ value: '$100', label: 'you put in', tone: 'muted' }, { value: '$10,000', label: 'years later', tone: 'good' }], ops: ['→'] },
        term: 'hundred-bagger',
      },
      {
        title: 'They start small',
        body: 'A company worth $50 billion would need to become worth $5 trillion to grow 100×. A company worth $300 million only needs to reach $30 billion. That is why the research looks at small companies few people follow yet.',
        points: ['Small: room to grow 100 times bigger', 'Overlooked: the price hasn’t caught up yet', 'But riskier: small companies fail more often'],
        term: 'marketCap',
      },
      {
        title: 'Growth on top of growth',
        body: 'Nobody grows 100× in a year. It happens through compounding: a business that grows about 26% a year doubles every 3 years — and after 20 years it is roughly 100 times bigger.',
        figure: { items: [{ value: '26%', label: 'growth a year' }, { value: '20 yrs', label: 'of patience' }, { value: '≈100×', label: 'bigger', tone: 'good' }], ops: ['×', '='] },
        term: 'compounding',
      },
    ],
    check: {
      prompt: 'Which company has the easier road to becoming a 100-bagger?',
      options: [
        { text: 'A famous company worth $500 billion', why: 'It would have to become worth $50 trillion. No company has ever come close to that.' },
        { text: 'A small, profitable company worth $400 million', correct: true, why: 'It “only” has to reach $40 billion — big, but plenty of companies have done it. Small size is room to grow.' },
        { text: 'Both — size doesn’t matter', why: 'Size matters a lot. The bigger a company already is, the harder it is to grow 100× more.' },
      ],
    },
    takeaway: 'Small company + growth that lasts for many years + your patience. All three are needed.',
    tryIt: { label: 'See today’s small company', hint: 'Check its size under Numbers → “Company size”.', to: 'today' },
  },
  {
    id: 'two-engines',
    title: 'The two engines',
    summary: 'The two reasons a share price goes up',
    minutes: 2,
    pages: [
      {
        title: 'Engine 1: the business earns more',
        body: 'Over many years, a share price follows the company’s profit. If profit grows 10 times, the share price tends to grow about 10 times too — even if nothing else changes.',
        figure: { items: [{ value: '$10M', label: 'profit today', tone: 'muted' }, { value: '$100M', label: 'profit in 15 yrs', tone: 'good' }], ops: ['→'] },
      },
      {
        title: 'Engine 2: people pay more for each $1 of profit',
        body: 'Investors decide how much a $1 of profit is worth. For an unknown small company they may pay $12. Once it’s famous and trusted, they may pay $30. Same profit, higher price.',
        figure: { items: [{ value: '12×', label: 'profit, when unknown', tone: 'muted' }, { value: '30×', label: 'profit, when trusted', tone: 'good' }], ops: ['→'] },
        term: 'peRatio',
      },
      {
        title: 'Together they multiply',
        body: 'When both engines run, they multiply rather than add. That’s how a company can become a 100-bagger without its profit growing 100 times.',
        figure: { items: [{ value: '40×', label: 'more profit' }, { value: '2.5×', label: 'higher price tag' }, { value: '100×', label: 'share price', tone: 'good' }], ops: ['×', '='] },
        points: ['Best case: small, cheap, and growing for years', 'Danger: paying a high price tag that later shrinks — engine 2 runs backwards'],
        term: 'twin-engines',
      },
    ],
    check: {
      prompt: 'A company’s profit grows 10×, and investors pay twice as much for each $1 of profit. Roughly what happens to the share price?',
      options: [
        { text: 'It grows about 12× (10 + 2)', why: 'Close, but the engines multiply, not add: 10 × 2 = 20.' },
        { text: 'It grows about 20×', correct: true, why: '10× more profit, times a price tag twice as high, gives about 20×.' },
        { text: 'It grows about 10× — only profit counts', why: 'Profit is the bigger engine, but the price people pay for it moves the share price too.' },
      ],
    },
    takeaway: 'Share price ≈ profit × the price tag on each $1 of profit. Look for both to grow — and beware a price tag that’s already high.',
    tryIt: { label: 'Try the two engines on today’s pick', hint: 'Full research → Story: move the dials and watch the result.', to: 'today' },
  },
  {
    id: 'real-money',
    title: 'Does it make real money?',
    summary: 'Return on capital and free cash flow',
    minutes: 3,
    pages: [
      {
        title: 'Growth has to be paid for',
        body: 'To grow, a company spends money: new stores, more engineers, bigger factories. The question is how much profit each dollar it spends brings back.',
        points: ['Great companies: every $100 put in earns $20 or more a year', 'Ordinary companies: $5–10 a year — like a savings account with extra risk'],
      },
      {
        title: 'Return on capital',
        body: 'This number tells you how much profit a company earns each year on the money invested in it. A high, steady number means it can reinvest its own profits and grow without borrowing or selling new shares.',
        figure: { items: [{ value: '25%', label: 'Company A', tone: 'good' }, { value: '6%', label: 'Company B', tone: 'bad' }], ops: ['vs'], caption: 'Profit a year for every $100 invested' },
        term: 'roic',
      },
      {
        title: 'Free cash flow: the cash that’s left',
        body: 'Profit on paper can look good while the bank account shrinks. Free cash flow is the cash left after paying for everything needed to run and grow the business. It’s harder to fake, and it’s what pays for growth.',
        points: ['Positive and rising: the business funds itself', 'Negative for years: it keeps needing outside money'],
        term: 'freeCashFlow',
      },
    ],
    check: {
      prompt: 'Two companies each invest $100. A earns $25 a year from it, B earns $6. Which one is better set up to grow on its own?',
      options: [
        { text: 'Company A — 25% return on capital', correct: true, why: 'A can reinvest its profit at 25% a year, which is how compounding gets going.' },
        { text: 'Company B — it’s probably cheaper', why: 'It might be cheaper, but at 6% a year its growth would be slow and costly. A cheap price doesn’t fix a weak business.' },
        { text: 'No difference if both are growing', why: 'Growth that costs a lot of money is fragile. How much each dollar earns back matters as much as the growth.' },
      ],
    },
    takeaway: 'Look for companies that earn a lot on every dollar they invest — and turn that into real cash.',
    tryIt: { label: 'Check these numbers on today’s pick', hint: 'Full research → Numbers → “Return on capital”.', to: 'today' },
  },
];

// ---------------------------------------------------------------- progress

export interface LessonResult {
  /** When the lesson was finished (ms). */
  doneAt: number;
  /** Whether the check question was answered right on the first try. */
  firstTry: boolean;
}

export type CourseProgress = Record<string, LessonResult>;

const KEY = 'hb.course';
const listeners = new Set<() => void>();
let cache: CourseProgress | null = null;

export function readProgress(): CourseProgress {
  if (!cache) {
    const raw = storage.get<unknown>(KEY, {});
    cache = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as CourseProgress) : {};
  }
  return cache;
}

/** Record a finished lesson. A later retake keeps the first finish date. */
export function finishLesson(id: string, firstTry: boolean, now = Date.now()) {
  if (!findLesson(id)) return;
  const prev = readProgress();
  const was = prev[id];
  cache = { ...prev, [id]: { doneAt: was?.doneAt ?? now, firstTry: was ? was.firstTry : firstTry } };
  storage.set(KEY, cache);
  listeners.forEach((l) => l());
}

/** For tests. */
export function resetProgressCache() {
  cache = null;
}

export function useCourseProgress(): CourseProgress {
  return useSyncExternalStore((cb) => (listeners.add(cb), () => void listeners.delete(cb)), readProgress);
}

export function findLesson(id: string | undefined): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

export type LessonState = 'done' | 'next' | 'later';

export interface CourseSummary {
  done: number;
  total: number;
  minutesLeft: number;
  /** The first lesson not yet done; undefined when the course is finished. */
  next?: Lesson;
  states: Record<string, LessonState>;
}

/** Where someone is in the course. Lessons can be taken in any order; "next" is the first not done. */
export function summarize(progress: CourseProgress, lessons: Lesson[] = LESSONS): CourseSummary {
  const states: Record<string, LessonState> = {};
  let next: Lesson | undefined;
  let done = 0;
  let minutesLeft = 0;
  for (const l of lessons) {
    if (progress[l.id]) { states[l.id] = 'done'; done++; continue; }
    minutesLeft += l.minutes;
    if (!next) { next = l; states[l.id] = 'next'; } else states[l.id] = 'later';
  }
  return { done, total: lessons.length, minutesLeft, next, states };
}

/** The lesson after this one in course order, if any. */
export function lessonAfter(id: string, lessons: Lesson[] = LESSONS): Lesson | undefined {
  const i = lessons.findIndex((l) => l.id === id);
  return i >= 0 ? lessons[i + 1] : undefined;
}

/** Steps of one lesson: its reading pages, then the check question, then the "done" page. */
export function lessonSteps(lesson: Lesson): number {
  return lesson.pages.length + 2;
}
