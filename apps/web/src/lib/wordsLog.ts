import { useSyncExternalStore } from 'react';
import { plainWord } from './plainWords.ts';
import { storage } from './storage.ts';

/**
 * "Money words, in plain words" — made yours. Every word you open in the research is remembered (newest first, with
 * the sentence and the stock it came from), words you say you already know stop being underlined, and the one-time
 * "tap an underlined word" hint is retired once you've used it. Kept on this device (instant, offline) and in the
 * account at `users/{uid}/learn/words` (see `wordsSync.ts`).
 */
export interface LookedUp {
  /** The word's id in `PLAIN_WORDS`. */
  id: string;
  /** When you last opened it. */
  at: string;
  /** How many times you've opened it (across devices: the larger count wins). */
  times: number;
  /** Where you last met it. */
  ticker?: string;
  reportId?: string;
  /** The sentence it sat in (trimmed), so Learn can show the word in context. */
  context?: string;
}

/** "I know this one": on/off with when, so an undo on one device beats an older tap on another. */
export interface Known { on: boolean; at: string }

/** "Do you remember?": how you did on a word the last time it came up. */
export interface Recall {
  /** When it last came up. */
  at: string;
  /** Your last answer was right. */
  right: boolean;
  /** Right answers in a row (0 after a miss). */
  streak: number;
}

export interface WordsProgress {
  looked: LookedUp[];
  known: Record<string, Known>;
  /** When the "tap an underlined word" hint was retired (you opened a word, or closed the hint). */
  hintDone?: string;
  /** "Do you remember?" — per word, the last time it came up. */
  recall?: Record<string, Recall>;
  /** The last "Do you remember?" round. */
  lastRound?: { at: string; right: number; total: number };
}

/** The most looked-up words kept (oldest drop off). */
export const MAX_LOOKED = 80;
/** Longest sentence kept with a word. */
const MAX_CONTEXT = 280;

export const emptyWordsProgress = (): WordsProgress => ({ looked: [], known: {} });

const isIso = (x: unknown): x is string => typeof x === 'string' && !Number.isNaN(Date.parse(x));
const str = (x: unknown, max: number) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : undefined);
const newestFirst = (a: LookedUp, b: LookedUp) => Date.parse(b.at) - Date.parse(a.at);

/** Read whatever was stored (device or account) into a valid progress: unknown words and bad fields are dropped. */
export function cleanWords(raw: unknown): WordsProgress {
  const out = emptyWordsProgress();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  const seen = new Set<string>();
  if (Array.isArray(r.looked)) {
    for (const x of r.looked as unknown[]) {
      if (!x || typeof x !== 'object') continue;
      const l = x as Record<string, unknown>;
      if (typeof l.id !== 'string' || !plainWord(l.id) || !isIso(l.at) || seen.has(l.id)) continue;
      seen.add(l.id);
      const times = typeof l.times === 'number' && l.times >= 1 ? Math.min(999, Math.floor(l.times)) : 1;
      const item: LookedUp = { id: l.id, at: l.at, times };
      const ticker = str(l.ticker, 12); if (ticker) item.ticker = ticker;
      const reportId = str(l.reportId, 80); if (reportId) item.reportId = reportId;
      const context = str(l.context, MAX_CONTEXT); if (context) item.context = context;
      out.looked.push(item);
    }
  }
  out.looked.sort(newestFirst);
  out.looked = out.looked.slice(0, MAX_LOOKED);
  if (r.known && typeof r.known === 'object') {
    for (const [id, v] of Object.entries(r.known as Record<string, unknown>)) {
      if (!plainWord(id) || !v || typeof v !== 'object') continue;
      const k = v as Record<string, unknown>;
      if (typeof k.on === 'boolean' && isIso(k.at)) out.known[id] = { on: k.on, at: k.at };
    }
  }
  if (isIso(r.hintDone)) out.hintDone = r.hintDone;
  if (r.recall && typeof r.recall === 'object') {
    const recall: Record<string, Recall> = {};
    for (const [id, v] of Object.entries(r.recall as Record<string, unknown>)) {
      if (!plainWord(id) || !v || typeof v !== 'object') continue;
      const x = v as Record<string, unknown>;
      if (!isIso(x.at) || typeof x.right !== 'boolean') continue;
      const streak = typeof x.streak === 'number' && x.streak >= 0 ? Math.min(99, Math.floor(x.streak)) : 0;
      recall[id] = { at: x.at, right: x.right, streak: x.right ? Math.max(1, streak) : 0 };
    }
    if (Object.keys(recall).length) out.recall = recall;
  }
  const lr = r.lastRound as Record<string, unknown> | undefined;
  if (lr && typeof lr === 'object' && isIso(lr.at) && typeof lr.right === 'number' && typeof lr.total === 'number'
    && lr.total >= 1 && lr.total <= 20 && lr.right >= 0 && lr.right <= lr.total) {
    out.lastRound = { at: lr.at, right: Math.floor(lr.right), total: Math.floor(lr.total) };
  }
  return out;
}

/** A "Do you remember?" round is over: each word's answer is kept, and the round's score. */
export function recordRecall(p: WordsProgress, answers: { id: string; right: boolean }[], now = new Date()): WordsProgress {
  const at = now.toISOString();
  const recall = { ...(p.recall ?? {}) };
  let right = 0;
  for (const a of answers) {
    if (!plainWord(a.id)) continue;
    if (a.right) right++;
    recall[a.id] = { at, right: a.right, streak: a.right ? (recall[a.id]?.right ? recall[a.id]!.streak : 0) + 1 : 0 };
  }
  if (!answers.length) return p;
  return { ...p, recall, lastRound: { at, right, total: answers.length } };
}

/** You opened a word: it moves to the top of "Words you looked up" with this sentence and stock. */
export function recordLookup(p: WordsProgress, w: { id: string; ticker?: string; reportId?: string; context?: string }, now = new Date()): WordsProgress {
  if (!plainWord(w.id)) return p;
  const before = p.looked.find((l) => l.id === w.id);
  const item: LookedUp = { id: w.id, at: now.toISOString(), times: (before?.times ?? 0) + 1 };
  if (w.ticker) item.ticker = w.ticker;
  if (w.reportId) item.reportId = w.reportId;
  const context = str(w.context, MAX_CONTEXT);
  if (context) item.context = context;
  return {
    ...p,
    looked: [item, ...p.looked.filter((l) => l.id !== w.id)].slice(0, MAX_LOOKED),
    hintDone: p.hintDone ?? now.toISOString(),
  };
}

/** "I know this one" (on) or "Underline it again" (off). */
export function setKnown(p: WordsProgress, id: string, on: boolean, now = new Date()): WordsProgress {
  if (!plainWord(id)) return p;
  return { ...p, known: { ...p.known, [id]: { on, at: now.toISOString() } } };
}

/** The hint was closed without opening a word. */
export const retireHint = (p: WordsProgress, now = new Date()): WordsProgress => (p.hintDone ? p : { ...p, hintDone: now.toISOString() });

/** Ids you said you know — the research stops underlining them. */
export const knownIds = (p: WordsProgress): string[] => Object.entries(p.known).filter(([, k]) => k.on).map(([id]) => id).sort();

/** Words you looked up and haven't marked as known, newest first. */
export const stillLearning = (p: WordsProgress): LookedUp[] => p.looked.filter((l) => !p.known[l.id]?.on);

/**
 * Two copies of the same person's words (this device, the account) → one. Order-independent:
 * a word's latest look-up wins (count: the larger), each "I know this" the latest tap wins, the hint stays retired.
 */
export function mergeWords(a: WordsProgress, b: WordsProgress): WordsProgress {
  const byId = new Map<string, LookedUp>();
  for (const l of [...a.looked, ...b.looked]) {
    const prev = byId.get(l.id);
    if (!prev) { byId.set(l.id, l); continue; }
    const later = Date.parse(l.at) > Date.parse(prev.at) || (l.at === prev.at && JSON.stringify(l) > JSON.stringify(prev)) ? l : prev;
    byId.set(l.id, { ...later, times: Math.max(l.times, prev.times) });
  }
  const known: Record<string, Known> = {};
  for (const id of new Set([...Object.keys(a.known), ...Object.keys(b.known)])) {
    const x = a.known[id], y = b.known[id];
    known[id] = !x ? y! : !y ? x : Date.parse(y.at) > Date.parse(x.at) || (y.at === x.at && y.on) ? y : x;
  }
  const hints = [a.hintDone, b.hintDone].filter(isIso).sort();
  const out: WordsProgress = { looked: [...byId.values()].sort((m, n) => newestFirst(m, n) || (m.id < n.id ? -1 : 1)).slice(0, MAX_LOOKED), known };
  if (hints[0]) out.hintDone = hints[0];
  // Each word's recall: the later answer wins. The last round: the later one.
  const ra = a.recall ?? {}, rb = b.recall ?? {};
  const recall: Record<string, Recall> = {};
  for (const id of new Set([...Object.keys(ra), ...Object.keys(rb)])) {
    const x = ra[id], y = rb[id];
    recall[id] = !x ? y! : !y ? x : Date.parse(y.at) > Date.parse(x.at) || (y.at === x.at && JSON.stringify(y) > JSON.stringify(x)) ? y : x;
  }
  if (Object.keys(recall).length) out.recall = recall;
  const rounds = [a.lastRound, b.lastRound].filter((x): x is NonNullable<typeof x> => !!x)
    .sort((m, n) => Date.parse(n.at) - Date.parse(m.at) || JSON.stringify(n).localeCompare(JSON.stringify(m)));
  if (rounds[0]) out.lastRound = rounds[0];
  return out;
}

const canon = (p: WordsProgress) => JSON.stringify({
  looked: p.looked,
  known: Object.keys(p.known).sort().map((id) => [id, p.known[id]!.on, p.known[id]!.at]),
  hintDone: p.hintDone ?? null,
  recall: Object.keys(p.recall ?? {}).sort().map((id) => [id, p.recall![id]!.at, p.recall![id]!.right, p.recall![id]!.streak]),
  lastRound: p.lastRound ?? null,
});
export const sameWords = (a: WordsProgress, b: WordsProgress) => canon(a) === canon(b);
export const wordsEmpty = (p: WordsProgress) => !p.looked.length && !Object.keys(p.known).length && !p.hintDone && !p.recall && !p.lastRound;

/* ── This device ─────────────────────────────────────────────────────────── */

const KEY = 'hb.words';
let cache: WordsProgress | null = null;
const listeners = new Set<() => void>();

export function readWords(): WordsProgress {
  if (!cache) cache = cleanWords(storage.get<unknown>(KEY, null));
  return cache;
}

/** Replace this device's copy (account sync, or one of the actions below). */
export function writeWords(p: WordsProgress) {
  cache = p;
  storage.set(KEY, p);
  listeners.forEach((l) => l());
}

export const lookUpWord = (w: Parameters<typeof recordLookup>[1]) => writeWords(recordLookup(readWords(), w));
export const knowWord = (id: string, on: boolean) => writeWords(setKnown(readWords(), id, on));
export const saveRecall = (answers: { id: string; right: boolean }[]) => writeWords(recordRecall(readWords(), answers));
export const closeWordsHint = () => { const p = readWords(); if (!p.hintDone) writeWords(retireHint(p)); };

export function onWordsChange(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useWords(): WordsProgress {
  return useSyncExternalStore(onWordsChange, readWords);
}

/** Tests only: forget the in-memory copy. */
export const resetWordsCache = () => { cache = null; };
