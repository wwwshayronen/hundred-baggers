import { findWords, PLAIN_WORDS, plainWord, type PlainWord } from './plainWords.ts';
import type { LookedUp, WordsProgress } from './wordsLog.ts';

/**
 * "Do you remember?" — a short round on the money words you looked up in the research. Each question shows either
 * the word's meaning or the very sentence you met it in, with the word blanked out, and asks which word it is.
 * Words you missed last time come first, then ones you've never been asked, then the ones asked longest ago.
 * Pure: the screen and the Learn card read it, `wordsLog.ts` keeps the answers.
 */

/** A round asks at most this many words… */
export const WORDS_ROUND = 5;
/** …and needs at least this many looked-up words you're still learning (otherwise the answer is a guess). */
export const WORDS_MIN = 3;
/** Answers per question. */
const OPTIONS = 4;
/** Right this many times in a row → the round offers "I know this word". */
export const KNOW_STREAK = 2;
/** A word you got right comes back once it's rested this long (unless the round needs it to fill up). */
const REST_DAYS = 3;

export const BLANK = '_____';

export interface WordsQuestion {
  id: string;
  /** The word being asked. */
  word: string;
  /** 'meaning': "Which word means…?"; 'sentence': the research sentence you met it in, word blanked out. */
  kind: 'meaning' | 'sentence';
  /** The text shown, with the word replaced by `BLANK`. */
  prompt: string;
  /** Where the sentence came from (sentence questions): "NWND’s research". */
  ticker?: string;
  reportId?: string;
  /** The full, unblanked sentence (both kinds, when you met it in one) — shown after you answer. */
  context?: string;
  /** Word ids, the right one among them. */
  options: string[];
  /** You missed it last time. */
  missedBefore: boolean;
}

/** Small seeded random (mulberry32), so a round is the same for the same seed — and tests are stable. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Replace every place `id` shows up in `text` with a blank. Returns null when the word isn't there. */
export function blankOut(text: string, id: string): string | null {
  const hits = findWords(text).filter((h) => h.id === id);
  if (!hits.length) return null;
  let out = '', at = 0;
  for (const h of hits) { out += text.slice(at, h.start) + BLANK; at = h.end; }
  return out + text.slice(at);
}

/**
 * The meaning, without giving the word away: sentences that name the word itself ("Also called the order book.",
 * "The licensee is the one who pays.") are dropped; if every sentence names it, the word is blanked instead.
 */
export function meaningClue(w: PlainWord): string {
  const sentences = w.meaning.match(/[^.!?]+[.!?]+(?:\s|$)/g)?.map((s) => s.trim()) ?? [w.meaning];
  const clean = sentences.filter((s) => !findWords(s).some((h) => h.id === w.id) && !s.toLowerCase().includes(w.label.toLowerCase()));
  if (clean.length) return clean.join(' ');
  return blankOut(w.meaning, w.id) ?? w.meaning;
}

const DAY = 86_400_000;

/** Words worth asking now, most useful first. */
export function wordsToAsk(p: WordsProgress, now = new Date()): LookedUp[] {
  const learning = p.looked.filter((l) => !p.known[l.id]?.on && plainWord(l.id));
  const rank = (l: LookedUp) => {
    const r = p.recall?.[l.id];
    if (!r) return 1; // never asked
    if (!r.right) return 0; // missed last time
    return now.getTime() - Date.parse(r.at) >= REST_DAYS * DAY ? 2 : 3; // rested enough / asked recently
  };
  return learning
    .map((l, i) => ({ l, i, r: rank(l), at: p.recall?.[l.id] ? Date.parse(p.recall[l.id]!.at) : 0 }))
    .sort((a, b) => a.r - b.r || (a.r >= 2 ? a.at - b.at : a.i - b.i))
    .map((x) => x.l);
}

/** How many words a round would ask right now (0 when there aren't enough to start one). */
export function roundSize(p: WordsProgress): number {
  const n = p.looked.filter((l) => !p.known[l.id]?.on && plainWord(l.id)).length;
  return n >= WORDS_MIN ? Math.min(WORDS_ROUND, n) : 0;
}

/**
 * One round: up to 5 of your words. Every other question (when you met the word in a sentence) uses that sentence;
 * the rest use the meaning. Wrong answers come from your other looked-up words first (they're the ones you could mix
 * up), then from the dictionary — never a word the clue itself mentions.
 */
export function buildWordsRound(p: WordsProgress, opts: { seed?: number; now?: Date } = {}): WordsQuestion[] {
  const size = roundSize(p);
  if (!size) return [];
  const rand = seeded(opts.seed ?? Date.now());
  const picked = wordsToAsk(p, opts.now).slice(0, size);
  const yours = p.looked.map((l) => l.id).filter((id) => plainWord(id));
  const labelOf = (id: string) => plainWord(id)!.label.toLowerCase();

  const qs = picked.map((l, n): WordsQuestion => {
    const w = plainWord(l.id)!;
    const sentence = l.context ? blankOut(l.context, l.id) : null;
    const useSentence = !!sentence && (n % 2 === 0 || !meaningClue(w));
    const prompt = useSentence ? sentence! : meaningClue(w);
    const inClue = new Set(findWords(prompt).map((h) => h.id));
    // A distractor must not be named in the clue, nor share the answer's label (e.g. "Revenue" vs "Recurring revenue" is fine, two "Margin"s aren't).
    const ok = (id: string) => id !== w.id && !inClue.has(id) && labelOf(id) !== labelOf(w.id);
    const mine = shuffle(yours.filter(ok), rand);
    const rest = shuffle(PLAIN_WORDS.map((x) => x.id).filter((id) => ok(id) && !yours.includes(id)), rand);
    const wrong = [...mine, ...rest].slice(0, OPTIONS - 1);
    const q: WordsQuestion = {
      id: `${l.id}:${useSentence ? 's' : 'm'}`,
      word: l.id,
      kind: useSentence ? 'sentence' : 'meaning',
      prompt,
      options: shuffle([l.id, ...wrong], rand),
      missedBefore: p.recall?.[l.id]?.right === false,
    };
    if (l.context) q.context = l.context;
    if (l.ticker) q.ticker = l.ticker;
    if (l.reportId) q.reportId = l.reportId;
    return q;
  });
  return shuffle(qs, rand);
}

/** Words from a finished round you've now got right `KNOW_STREAK` times in a row — "I know this word" is offered. */
export function readyToKnow(p: WordsProgress, ids: string[]): string[] {
  return ids.filter((id) => !p.known[id]?.on && (p.recall?.[id]?.streak ?? 0) >= KNOW_STREAK);
}

/** The end-of-round line. Encouraging, never a grade on you as an investor. */
export function recallVerdict(right: number, total: number): { title: string; body: string } {
  if (right === total) return { title: 'You remembered them all', body: 'These words will read like plain English next time you meet them in the research.' };
  if (right * 2 >= total) return { title: `${right} of ${total} — most of them stuck`, body: 'The ones you missed come back first next round. Seeing them again in a real sentence is what makes them stick.' };
  return { title: `${right} of ${total} this time`, body: 'That’s normal for new words. The ones you missed come back first next round — a second look is usually enough.' };
}

/** The Learn card's line about your last round. */
export function lastRoundLine(p: WordsProgress): string | null {
  const r = p.lastRound;
  if (!r) return null;
  const missed = Object.entries(p.recall ?? {}).filter(([id, x]) => !x.right && !p.known[id]?.on).length;
  return `Last time: ${r.right} of ${r.total} remembered${missed ? ` · ${missed} to look at again` : ''}`;
}
