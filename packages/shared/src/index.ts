/**
 * Shared domain types used by both the server (which produces reports)
 * and the web app (which renders them). Keep this file dependency-free.
 */

export type CheckStatus = 'pass' | 'fail' | 'unclear';
export type Grade = 'good' | 'ok' | 'bad';
export type Unit = 'usd' | 'pct' | 'x' | 'count' | 'years';

export type MetricKey =
  | 'revenueGrowth'
  | 'freeCashFlow'
  | 'roic'
  | 'grossMargin'
  | 'netCash'
  | 'shareCount'
  | 'insiderOwnership'
  | 'marketCap'
  | 'priceToFcf'
  | 'peRatio';

export interface SeriesPoint {
  /** Usually a fiscal year, e.g. "2021". */
  label: string;
  value: number;
}

export interface Metric {
  key: MetricKey;
  label: string;
  /** Raw value in `unit`; null when not available. */
  value: number | null;
  unit: Unit;
  grade: Grade;
  /** Plain-language explanation written for THIS company. */
  explain: string;
  /** Optional history used for charts. */
  series?: SeriesPoint[];
  /** Where the number came from: a data provider or Claude's web research. */
  source: 'data-provider' | 'web-research';
}

export type SectionId = 'growth' | 'profitability' | 'safety' | 'price' | 'owners';

export interface Section {
  id: SectionId;
  title: string;
  /** One-line plain-language verdict for this section. */
  verdict: string;
  grade: Grade;
  metrics: Metric[];
}

export interface ChecklistItem {
  key: string;
  label: string;
  status: CheckStatus;
  note: string;
}

export interface Chapter {
  /** 1 = the original pick; 2+ = "keep researching" days. */
  day: number;
  date: string; // ISO date
  title: string;
  /** Markdown-light plain text (paragraphs separated by blank lines). */
  body: string;
  findings: string[];
  /** How this chapter moved the fit score (e.g. +1, -0.5). */
  scoreChange: number;
  /** Deep dives: the question (angle) this chapter answers. Older chapters only say it in the title. */
  angle?: DigAngle;
  /** Deep dives: the straight answer to that question, in 1–2 plain sentences. */
  answer?: string;
  /** When the server added it (ISO datetime) — tells which users' questions it answered. */
  addedAt?: string;
  /** Deep dives: the report's "must go right" item (0-based) this dive checked — answers `goal:<n>`. */
  goal?: number;
}

export type ReportStatus = 'new' | 'researching' | 'added' | 'watchlist' | 'passed';

export interface Report {
  id: string;
  createdAt: string; // ISO datetime
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  /** What the company actually does and sells, in everyday words (no industry jargon). */
  whatTheyDo?: string;
  /** The idea in one sentence a non-investor understands. */
  oneLiner: string;
  /** 3–5 short paragraphs: what the company does and why it could grow 100x. */
  story: string;
  /** 0–10: how well it fits the 100-bagger profile. */
  fitScore: number;
  checklist: ChecklistItem[];
  sections: Section[];
  twinEngines: {
    earningsGrowthPct: number | null;
    multipleNow: number | null;
    multipleFair: number | null;
    explain: string;
  };
  priceHistory: SeriesPoint[];
  bull: string[];
  bear: string[];
  mustGoRight: string[];
  killSwitches: string[];
  sources: { title: string; url: string }[];
  chapters: Chapter[];
  status: ReportStatus;
  /** Your own reason for watching or passing (per user, not part of the research). */
  decisionNote?: string;
  /** When you made your current call (ISO). */
  decidedAt?: string;
  /** Set when you sold it out of your 10 (per user). */
  sold?: SoldRecord;
  /** Earlier times you owned it and sold, before buying it back (per user), oldest first. */
  earlier?: SoldRecord[];
  /** While you're researching it: the question you asked Claude to dig into next (per user). */
  question?: DigQuestion;
}

/**
 * What a deep dive can dig into. When you ask Claude to keep researching a stock you pick one of these
 * (or let Claude choose); the daily run answers the most-asked one. Same list as research/GUIDE.md step 4.
 */
export const DIG_ANGLES = ['management', 'moat', 'bear', 'customers', 'valuation', 'news'] as const;
export type DigAngle = (typeof DIG_ANGLES)[number];
export const isDigAngle = (x: unknown): x is DigAngle => typeof x === 'string' && (DIG_ANGLES as readonly string[]).includes(x);

/**
 * A question about this company in particular: "is <must-go-right item n> still on track?" (`goal:0` = the first item).
 * The research answers it as a `news` dive (latest results and filings) with `goal: n`.
 */
export type GoalQuestion = `goal:${number}`;
export type DigQuestion = DigAngle | GoalQuestion;
/** Most reports list 2–4 things that must go right; only the first few become questions. */
export const MAX_GOAL_QUESTIONS = 4;
export const goalQuestion = (n: number): GoalQuestion => `goal:${n}`;
/** The must-go-right index a question asks about, or undefined for an angle question. */
export function goalIndex(q: unknown): number | undefined {
  const m = typeof q === 'string' ? /^goal:(\d)$/.exec(q) : null;
  const n = m ? Number(m[1]) : NaN;
  return n >= 0 && n < MAX_GOAL_QUESTIONS ? n : undefined;
}
export const isDigQuestion = (x: unknown): x is DigQuestion => isDigAngle(x) || goalIndex(x) !== undefined;
/** The angle a question is researched from: a goal check reads the latest results (`news`). */
export const questionAngle = (q: DigQuestion): DigAngle => (isDigAngle(q) ? q : 'news');

/** How older deep dives named their angle — in the title (research/GUIDE.md asked for the angle's name first). */
const ANGLE_IN_TITLE: Record<DigAngle, RegExp> = {
  management: /manage|insider|ceo|founder|board|leader|boss|who runs|pay(?:ed|s)?\b|compensation/i,
  moat: /moat|compet|rival|copy|edge/i,
  bear: /bear|risk|could fail|short.?seller|what could go wrong|devil/i,
  customers: /customer|unit economics|churn|retention|clients|pricing power/i,
  valuation: /valuation|scenario|10×|100×|10x|100x|what it.?s worth|fair price/i,
  news: /filing|news|results|quarter|earnings call|update|latest/i,
};

/** Every angle a deep dive looked at: its own `angle`, else every angle its title names. Day 1 (the pick) has none. */
export function chapterAngles(c: Pick<Chapter, 'day' | 'title' | 'angle'>): DigAngle[] {
  if (c.day <= 1) return [];
  if (c.angle && isDigAngle(c.angle)) return [c.angle];
  return DIG_ANGLES.filter((a) => ANGLE_IN_TITLE[a].test(c.title));
}

/**
 * The deep dive that answered a question asked at `askedAt` (ISO): the first chapter on that angle added after it.
 * Chapters without `addedAt` count from the day after their date (the run happens early in the morning).
 */
export function answeredBy<C extends Pick<Chapter, 'day' | 'title' | 'angle' | 'date' | 'addedAt' | 'goal'>>(
  question: DigQuestion | undefined, askedAt: string | undefined, chapters: C[],
): C | undefined {
  if (!question || !askedAt) return undefined;
  return chapters.find((c) => answers(c, question) && (c.addedAt ? c.addedAt > askedAt : c.date > askedAt.slice(0, 10)));
}

/** Does this chapter answer the question? A goal question needs a dive on that very item; an angle, any dive on it. */
export function answers(c: Pick<Chapter, 'day' | 'title' | 'angle' | 'goal'>, question: DigQuestion): boolean {
  const g = goalIndex(question);
  if (g !== undefined) return c.day > 1 && c.goal === g;
  return chapterAngles(c).includes(question as DigAngle);
}

/** How many people asked each question about one report. No question (or an unknown one) counts as "any". */
export function tallyQuestions(asked: unknown[]): Partial<Record<DigQuestion | 'any', number>> {
  const out: Partial<Record<DigQuestion | 'any', number>> = {};
  for (const q of asked) {
    const k = isDigQuestion(q) ? q : 'any';
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/** A holding you sold out of your 10: when, after how long, and why (a reason id from the sell check). */
export interface SoldRecord {
  at: string;
  /** When it went into your 10. */
  addedAt: string;
  reason: string;
  /** Why you sold, as saved then — `decisionNote` changes if you later watch or pass on it. */
  why?: string;
  /** Why you bought it ('' = you never wrote it down). Missing on sales from before this was kept. */
  note?: string;
  /** What you did while you owned it: your last story check and the times you nearly sold. */
  storyCheck?: StoryCheck;
  kept?: KeptMoment[];
  /** What you answered before buying it. */
  before?: BuyAnswers;
  /** Swapped out for this stock (its ticker), rather than sold on its own. */
  swappedFor?: string;
}

/** "Before you add": what you answered when you put it in your 10. A question you skipped is missing. */
export type BuyAnswer = 'yes' | 'unsure';
export type BuyAnswers = Partial<Record<'explain' | 'risks' | 'hold', BuyAnswer>>;

/** A time you thought about selling a holding and kept it (a reason id from the sell check). */
export interface KeptMoment {
  at: string;
  reason: string;
  /** Sold only part (e.g. to cover a money need) — it stayed in your 10. */
  part?: boolean;
}

export interface Holding {
  slot: number; // 1..10
  ticker: string;
  name: string;
  reportId: string;
  addedAt: string;
  note: string;
  /** Your latest "is the story still true?" check-up (optional; older holdings have none). */
  storyCheck?: StoryCheck;
  /** Times you went through "Thinking of selling?" and kept it, oldest first (at most 10). */
  kept?: KeptMoment[];
  /** What you answered in "Before you add" (optional; older holdings have none). */
  before?: BuyAnswers;
}

/** How a part of the story looks now: 'good' = the story holds, 'bad' = it broke. */
export type StoryAnswer = 'good' | 'unsure' | 'bad';

/** One check-up of a holding against its research — answers line up with the report's lists. */
export interface StoryCheck {
  at: string;
  /** One per `mustGoRight` item: still happening? */
  keep: StoryAnswer[];
  /** One per `killSwitches` item: good = hasn't happened. */
  rethink: StoryAnswer[];
}

/** Per-user research filters. Users with identical filters share the same daily pick. */
export interface ResearchSettings {
  maxMarketCapUsd: number;
  minRoicPct: number;
  minInsiderPct: number;
  /** Empty = any market. */
  markets: string[];
  avoidSectors: string[];
}

export const PORTFOLIO_SIZE = 10;

/** Plain-language labels; the professional term goes in the info sheet. */
export const METRIC_META: Record<MetricKey, { label: string; unit: Unit; section: SectionId }> = {
  revenueGrowth: { label: 'Sales growth / yr', unit: 'pct', section: 'growth' },
  freeCashFlow: { label: 'Free cash flow', unit: 'usd', section: 'profitability' },
  roic: { label: 'Return on capital', unit: 'pct', section: 'profitability' },
  grossMargin: { label: 'Gross margin', unit: 'pct', section: 'profitability' },
  netCash: { label: 'Cash minus debt', unit: 'usd', section: 'safety' },
  shareCount: { label: 'Share dilution / yr', unit: 'pct', section: 'safety' },
  insiderOwnership: { label: 'Owned by insiders', unit: 'pct', section: 'owners' },
  marketCap: { label: 'Company size', unit: 'usd', section: 'price' },
  priceToFcf: { label: 'Price / free cash flow', unit: 'x', section: 'price' },
  peRatio: { label: 'Price / earnings', unit: 'x', section: 'price' },
};

export const SECTION_TITLES: Record<SectionId, string> = {
  growth: 'Is it growing?',
  profitability: 'Does it make real money?',
  safety: 'Can it survive bad times?',
  price: 'Is the price fair?',
  owners: 'Do the bosses have skin in the game?',
};

export const DEFAULT_RESEARCH_SETTINGS: ResearchSettings = {
  maxMarketCapUsd: 1_000_000_000,
  minRoicPct: 15,
  minInsiderPct: 10,
  markets: ['US', 'Canada', 'UK', 'Europe', 'Israel'],
  avoidSectors: ['Biotech', 'Mining', 'Crypto'],
};

export const MARKET_OPTIONS = ['US', 'Canada', 'UK', 'Europe', 'Israel', 'Asia', 'Australia'];
export const SECTOR_OPTIONS = ['Biotech', 'Mining', 'Oil & gas', 'Banks', 'Crypto', 'Cannabis', 'Real estate'];

/** Stable, order-independent form used to group users with the same filters. */
export function normalizeSettings(s: Partial<ResearchSettings>): ResearchSettings {
  const d = DEFAULT_RESEARCH_SETTINGS;
  return {
    maxMarketCapUsd: s.maxMarketCapUsd ?? d.maxMarketCapUsd,
    minRoicPct: s.minRoicPct ?? d.minRoicPct,
    minInsiderPct: s.minInsiderPct ?? d.minInsiderPct,
    markets: [...(s.markets ?? d.markets)].sort(),
    avoidSectors: [...(s.avoidSectors ?? d.avoidSectors)].sort(),
  };
}

export * from './tips.ts';
export * from './delivery.ts';
export * from './morning.ts';
export * from './week.ts';
