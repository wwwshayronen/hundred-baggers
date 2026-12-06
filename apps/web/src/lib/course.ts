import { useSyncExternalStore } from 'react';
import type { ReportTab } from '../app/routes.ts';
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
  tryIt: { label: string; hint: string; place: TryPlace };
}

/**
 * The exact spot a lesson's "Try it" opens. `report` means today's pick (or the Today
 * screen when there is none); `focus` names what to point out there — metric keys on
 * Numbers, "engines" on Story, "road" on Simulate (elements marked `data-spot`).
 */
export type TryPlace =
  | { screen: 'report'; tab: ReportTab; focus?: string[] }
  | { screen: 'simulate'; focus?: string[] }
  | { screen: 'portfolio' | 'history' };

/** Spots a lesson may point at outside the metric keys. */
export const EXTRA_SPOTS = ['engines', 'road'] as const;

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
        figure: { items: [{ value: '26%', label: 'growth a year' }, { value: '20', label: 'years' }, { value: '≈100×', label: 'bigger', tone: 'good' }], ops: ['for', '→'] },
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
    tryIt: { label: 'See how big today’s company is', hint: 'Opens its numbers at “Company size”.', place: { screen: 'report', tab: 'numbers', focus: ['marketCap'] } },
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
    tryIt: { label: 'Try the two engines on today’s pick', hint: 'Opens “How it could get to 100×” — move the dials and watch.', place: { screen: 'report', tab: 'story', focus: ['engines'] } },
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
    tryIt: { label: 'Check these numbers on today’s pick', hint: 'Opens its numbers at “Return on capital” and “Free cash flow”.', place: { screen: 'report', tab: 'numbers', focus: ['roic', 'freeCashFlow'] } },
  },
  {
    id: 'owners-and-survival',
    title: 'Owners who last',
    summary: 'Bosses with skin in the game, and surviving bad years',
    minutes: 3,
    pages: [
      {
        title: 'The boss owns a real piece',
        body: 'When the people running a company own a big slice of it, their money goes up and down with yours. They tend to think in decades, spend carefully, and avoid risky bets that only look good for one year.',
        figure: { items: [{ value: '15%', label: 'founder-led small company', tone: 'good' }, { value: 'under 1%', label: 'typical big-company boss', tone: 'muted' }], ops: ['vs'], caption: 'How much of the company the boss owns' },
        term: 'insiderOwnership',
      },
      {
        title: 'Your slice shouldn’t shrink',
        body: 'Companies can print new shares to raise money or pay staff. Each new share makes your slice of the company smaller. A little is normal; a lot, year after year, quietly eats your return.',
        figure: { items: [{ value: '100M', label: 'shares this year', tone: 'muted' }, { value: '150M', label: 'shares in 3 years', tone: 'bad' }], ops: ['→'], caption: 'Your slice is now a third smaller' },
        term: 'shareCount',
      },
      {
        title: 'Cash to survive a bad year',
        body: 'Every company hits a bad year. One with more cash than debt can keep going and even buy rivals cheaply. One with heavy debt may have to sell new shares at a low price — or go under — just before things get better.',
        points: ['More cash than debt: can wait out a storm', 'Lots of debt: a bad year can be the last one'],
        term: 'netCash',
      },
    ],
    check: {
      prompt: 'Which boss is most likely to think like you, a shareholder?',
      options: [
        { text: 'A founder who owns 20% of the company and takes a modest salary', correct: true, why: 'Most of their wealth is the same shares you own, so they win only when you win.' },
        { text: 'A hired boss with a huge salary who owns almost no shares', why: 'They get paid well whether the share price rises or falls, so their interests and yours can drift apart.' },
        { text: 'It doesn’t matter, as long as the boss is famous', why: 'Fame doesn’t pay you. What the boss owns tells you more about how they’ll act.' },
      ],
    },
    takeaway: 'Look for bosses who own a real piece, a share count that isn’t ballooning, and more cash than debt.',
    tryIt: { label: 'Check who owns today’s pick', hint: 'Opens its numbers at “Owned by insiders”, “Share dilution” and “Cash minus debt”.', place: { screen: 'report', tab: 'numbers', focus: ['insiderOwnership', 'shareCount', 'netCash'] } },
  },
  {
    id: 'price-you-pay',
    title: 'The price you pay',
    summary: 'Why a great company can still be a bad buy',
    minutes: 3,
    pages: [
      {
        title: 'Great company, bad buy',
        body: 'Remember engine 2: the price tag on each $1 of profit. If you buy when that price tag is very high, it can shrink later — and wipe out years of real growth.',
        figure: { items: [{ value: '3×', label: 'more profit', tone: 'good' }, { value: '⅓×', label: 'price tag', tone: 'bad' }, { value: '1×', label: 'share price', tone: 'muted' }], ops: ['×', '='], caption: 'Profit tripled, but the price tag fell from 60× to 20× profit. The share price went nowhere.' },
        term: 'twin-engines',
      },
      {
        title: 'Reading the price tag',
        body: 'The app compares the company’s total price with the free cash it makes each year. “Price / free cash flow” of 15 means you pay $15 for every $1 of cash the business brings in a year. Lower is cheaper.',
        figure: { items: [{ value: '$15', label: 'you pay', tone: 'muted' }, { value: '$1', label: 'free cash a year' }], ops: ['for'], caption: 'Price / free cash flow of 15' },
        term: 'priceToFcf',
      },
      {
        title: 'Cheap for a reason?',
        body: 'A low price tag is only a bargain if the business is healthy. Sometimes a stock is cheap because sales are shrinking or debt is piling up. Price and quality go together.',
        points: ['Cheap and growing, with strong numbers: what the research looks for', 'Cheap and shrinking: often a trap', 'Very expensive: everything has to go right'],
      },
    ],
    check: {
      prompt: 'A wonderful company costs 80× its profit. A good, fast-growing one costs 15×. Which gives engine 2 more room to help you?',
      options: [
        { text: 'The wonderful one — great companies always win', why: 'At 80× the price tag is far more likely to shrink than grow, so even strong growth can be eaten up.' },
        { text: 'The good one at 15×', correct: true, why: 'At 15× there’s room for investors to pay more later as the company proves itself — both engines can run.' },
        { text: 'Neither — price doesn’t matter if you hold for years', why: 'Over many years profit matters most, but the price you start from still decides a big part of your result.' },
      ],
    },
    takeaway: 'A good business at a fair price beats a wonderful business at any price.',
    tryIt: { label: 'See today’s pick’s price tag', hint: 'Opens its numbers at “Price / free cash flow” and “Price / earnings”.', place: { screen: 'report', tab: 'numbers', focus: ['priceToFcf', 'peRatio'] } },
  },
  {
    id: 'holding-and-selling',
    title: 'Holding through the drops',
    summary: 'Big falls are normal — and when to actually sell',
    minutes: 3,
    pages: [
      {
        title: 'Every big winner fell hard',
        body: 'Many of the biggest winners fell by half or more on the way up — some of them several times. Holding a future 100-bagger means sitting through falls that feel like the end.',
        figure: { items: [{ value: '−50%', label: 'a fall on the way', tone: 'bad' }, { value: '+100%', label: 'needed just to get back', tone: 'muted' }], ops: ['→'] },
        term: 'drawdown',
      },
      {
        title: 'Sell the story, not the price',
        body: 'When the price drops, the useful question isn’t “will it fall more?” but “is the reason I bought it still true?” Write that reason down when you buy, and check it every few months.',
        points: ['Price down, story still true: the method says keep holding', 'Story broken (growth stopped, debt piling up, owners selling): time to rethink', 'Price up a lot: not by itself a reason to sell'],
        term: 'thesis',
      },
      {
        title: 'Never bet it all on one',
        body: 'Small companies fail more often than big ones, and even good research is wrong a lot. Spreading your money over several companies means one failure hurts but doesn’t sink you. Only use money you can leave alone for years.',
        points: ['About 10 small positions, like the app’s “My 10”', 'No borrowed money: a deep fall could wipe you out'],
        term: 'diversification',
      },
    ],
    check: {
      prompt: 'A stock you own falls 40% in a month, but its sales and profits keep growing as planned. What does the 100-bagger method suggest?',
      options: [
        { text: 'Sell now, before it falls further', why: 'Selling on price alone is how most people miss their 100-baggers. The business itself hasn’t changed.' },
        { text: 'Check the story — if it’s still true, keep holding', correct: true, why: 'Prices swing far more than businesses do. If the reason you bought it still holds, the drop is the bumpy road, not a broken story.' },
        { text: 'Borrow money to buy much more', why: 'Never borrow to buy small, risky stocks. Another fall could force you to sell at the worst time.' },
      ],
    },
    takeaway: 'Expect big drops. Sell when the story breaks, not when the price falls — and only invest money you can leave alone for years.',
    tryIt: { label: 'Ride a 100-bagger’s bumpy road', hint: 'Opens Simulate at “The bumpy road to 100×” — would you have held on?', place: { screen: 'simulate', focus: ['road'] } },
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
const SNOOZE_KEY = 'hb.course.snoozeUntil';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let cache: CourseProgress | null = null;

/** Keep only well-formed results for lessons that exist (remote data and old storage are untrusted). */
export function cleanProgress(raw: unknown): CourseProgress {
  const out: CourseProgress = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!findLesson(id) || !v || typeof v !== 'object') continue;
    const { doneAt, firstTry } = v as Partial<LessonResult>;
    if (typeof doneAt !== 'number' || !Number.isFinite(doneAt) || doneAt <= 0) continue;
    out[id] = { doneAt, firstTry: firstTry === true };
  }
  return out;
}

/**
 * Progress from two places (this device and the account) as one: every lesson finished in
 * either counts, and when both have it the earlier finish (and its first-try result) wins.
 */
export function mergeProgress(a: CourseProgress, b: CourseProgress): CourseProgress {
  const out: CourseProgress = { ...a };
  for (const [id, r] of Object.entries(b)) {
    const mine = out[id];
    if (!mine || r.doneAt < mine.doneAt) out[id] = r;
  }
  return out;
}

export function sameProgress(a: CourseProgress, b: CourseProgress): boolean {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length
    && ka.every((k) => b[k] && b[k].doneAt === a[k]!.doneAt && b[k].firstTry === a[k]!.firstTry);
}

export function readProgress(): CourseProgress {
  if (!cache) cache = cleanProgress(storage.get<unknown>(KEY, {}));
  return cache;
}

/** Replace this device's progress (used when syncing with the account). */
export function writeProgress(p: CourseProgress) {
  cache = p;
  storage.set(KEY, cache);
  emit();
}

/** Record a finished lesson. A later retake keeps the first finish date. */
export function finishLesson(id: string, firstTry: boolean, now = Date.now()) {
  if (!findLesson(id)) return;
  const prev = readProgress();
  const was = prev[id];
  writeProgress({ ...prev, [id]: { doneAt: was?.doneAt ?? now, firstTry: was ? was.firstTry : firstTry } });
}

/** For tests. */
export function resetProgressCache() {
  cache = null;
}

/** Listen for any change to progress or to the Today nudge. */
export function onCourseChange(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useCourseProgress(): CourseProgress {
  return useSyncExternalStore(onCourseChange, readProgress);
}

// ---------------------------------------------------------------- the nudge on Today

/** "Not now" on Today hides the next-lesson card for this many days. */
export const SNOOZE_DAYS = 3;

export function snoozeNudge(now = Date.now()) {
  storage.set(SNOOZE_KEY, now + SNOOZE_DAYS * 86_400_000);
  emit();
}

export function nudgeSnoozed(now = Date.now()): boolean {
  const until = storage.get<unknown>(SNOOZE_KEY, 0);
  return typeof until === 'number' && until > now;
}

export function useNudgeSnoozed(): boolean {
  return useSyncExternalStore(onCourseChange, () => nudgeSnoozed());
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

/**
 * Where to go after finishing a lesson: the next one in course order if it isn't done yet,
 * otherwise the first lesson still left (people take lessons out of order), or none when the course is done.
 */
export function lessonToTakeAfter(id: string, progress: CourseProgress, lessons: Lesson[] = LESSONS): Lesson | undefined {
  const inOrder = lessonAfter(id, lessons);
  if (inOrder && !progress[inOrder.id]) return inOrder;
  return lessons.find((l) => l.id !== id && !progress[l.id]);
}

/** Steps of one lesson: its reading pages, then the check question, then the "done" page. */
export function lessonSteps(lesson: Lesson): number {
  return lesson.pages.length + 2;
}
