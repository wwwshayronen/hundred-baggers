/**
 * "Heard about a stock?" — asking Claude to research a company you heard about somewhere else.
 *
 * Flow: the app saves a request at users/{uid}/tips/{key} → GET /api/public/queue lists waiting tips (counts only,
 * no user ids) → the daily run answers each in research/drafts/<date>.json `tipAnswers` → ingest stores the answer in
 * tipAnswers/{key} (server only) and copies it onto every waiting request with that key.
 * Dependency-free so it runs with plain `node` (type stripping).
 */

/** Where the tip came from — the same ids as the tip check in the app. */
export const TIP_SOURCE_IDS = ['friend', 'social', 'news', 'paid', 'self'] as const;
export type TipSourceId = (typeof TIP_SOURCE_IDS)[number];
export const isTipSource = (x: unknown): x is TipSourceId => typeof x === 'string' && (TIP_SOURCE_IDS as readonly string[]).includes(x);

/**
 * How Claude answered a tip:
 * - `researched` — it could fit: full research, `reportId` points at it (today's or an earlier report);
 * - `not-a-fit` — a short, plain "why it isn't a 100-bagger candidate", with the reasons and sources;
 * - `not-found` — Claude couldn't tell which listed company was meant (or it isn't listed).
 */
export const TIP_VERDICTS = ['researched', 'not-a-fit', 'not-found'] as const;
export type TipVerdict = (typeof TIP_VERDICTS)[number];

/** Answers per day — tips share the run with picks and deep dives. */
export const MAX_TIP_ANSWERS = 4;
/** A stored answer is reused for a new request with the same key for this long; after that the company is checked again. */
export const TIP_ANSWER_FRESH_DAYS = 30;

export interface TipAnswer {
  verdict: TipVerdict;
  /** The straight answer in 1–2 plain sentences — the first thing the person reads. */
  answer: string;
  ticker?: string;
  name?: string;
  /** `researched`: the report to open. */
  reportId?: string;
  /** `not-a-fit`: 2–4 plain reasons, most important first. */
  reasons?: string[];
  sources?: { title: string; url: string }[];
  /** The research day that answered it (YYYY-MM-DD). */
  date: string;
}

/** A person's request, as saved at users/{uid}/tips/{key}. */
export interface TipRequest {
  key: string;
  /** What they typed, tidied (`cleanQuery`). */
  query: string;
  source?: TipSourceId;
  hooks?: string[];
  /** ISO time they asked. */
  askedAt: string;
  answer?: TipAnswer;
  /** You asked for an update: the answer you had, kept until the new one comes. */
  previous?: TipAnswer;
  answeredAt?: string;
  /** ISO time the person first opened the answer — until then Today shows "Claude answered your tip". */
  seenAt?: string;
}

/**
 * One key per company name or ticker as typed: lower case, letters and digits joined by "-", no "$" in front.
 * "$NWND" → "nwnd", "Northwind Labs, Inc." → "northwind-labs-inc", "BRK.B" → "brk-b". Empty if nothing readable.
 * Also a safe Firestore document id.
 */
export function tipKey(query: string): string {
  return query
    .toLowerCase()
    .replace(/^[\s$]+/, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

/** Has this answer been given within the last `TIP_ANSWER_FRESH_DAYS` (so a new request can reuse it)? */
export function tipAnswerFresh(answer: Pick<TipAnswer, 'date'> | undefined, now = new Date()): boolean {
  if (!answer?.date) return false;
  const age = (now.getTime() - Date.parse(`${answer.date}T00:00:00Z`)) / 86_400_000;
  return age >= 0 ? age <= TIP_ANSWER_FRESH_DAYS : true;
}

/** A waiting request as the research queue lists it — counted across people, never named. */
export interface QueuedTip {
  key: string;
  /** The most common spelling people typed. */
  query: string;
  requests: number;
  /** Where people heard about it, e.g. { social: 2, friend: 1 } — the answer can speak to the hype. */
  heardFrom: Partial<Record<TipSourceId, number>>;
  /** When the first person asked (ISO). */
  since: string;
}

/**
 * Waiting requests → the queue's `tips[]`: one entry per key, most-asked first (then longest waiting).
 * Requests that already have an answer, or whose key has a fresh stored answer (it is copied over on the next boot),
 * are left out.
 */
export function queueTips(
  requests: readonly Pick<TipRequest, 'key' | 'query' | 'source' | 'askedAt' | 'answer'>[],
  stored: ReadonlyMap<string, Pick<TipAnswer, 'date'>> = new Map(),
  now = new Date(),
): QueuedTip[] {
  const byKey = new Map<string, { spellings: Map<string, number>; requests: number; heardFrom: QueuedTip['heardFrom']; since: string }>();
  for (const r of requests) {
    if (r.answer || !r.key || tipKey(r.key) !== r.key) continue;
    if (tipAnswerFresh(stored.get(r.key), now)) continue;
    const e = byKey.get(r.key) ?? { spellings: new Map<string, number>(), requests: 0, heardFrom: {} as QueuedTip['heardFrom'], since: r.askedAt };
    e.requests++;
    const q = (r.query ?? '').trim() || r.key;
    e.spellings.set(q, (e.spellings.get(q) ?? 0) + 1);
    if (isTipSource(r.source)) e.heardFrom[r.source] = (e.heardFrom[r.source] ?? 0) + 1;
    if (r.askedAt && r.askedAt < e.since) e.since = r.askedAt;
    byKey.set(r.key, e);
  }
  return [...byKey.entries()]
    .map(([key, e]) => ({
      key,
      query: [...e.spellings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0],
      requests: e.requests,
      heardFrom: e.heardFrom,
      since: e.since,
    }))
    .sort((a, b) => b.requests - a.requests || a.since.localeCompare(b.since));
}
