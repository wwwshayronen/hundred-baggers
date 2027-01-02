import { useSyncExternalStore } from 'react';
import { cleanTraits, type TraitId } from './findTraits.ts';
import { storage } from './storage.ts';

/**
 * "What you look for" — the traits you chose on Find as your own yardstick. Every report and Today's pick say
 * how the company matches them. Saved on purpose (exploring a starting point or "Find more like this" never
 * changes it), kept on this device for instant reads and in the account (`users/{uid}/find/lookFor`, see
 * `lookForSync.ts`) so every device shows the same match.
 */
export interface LookFor {
  /** The traits, in the catalogue's order. Empty = you cleared it. */
  traits: TraitId[];
  /** When you last saved or cleared it (ISO). Newest wins when two devices disagree. */
  savedAt: string;
}

export const EMPTY_LOOK_FOR: LookFor = { traits: [], savedAt: '' };

/** Reads a saved value from storage or the account, whatever shape it arrives in. */
export function cleanLookFor(raw: unknown): LookFor {
  if (!raw || typeof raw !== 'object') return EMPTY_LOOK_FOR;
  const r = raw as { traits?: unknown; savedAt?: unknown };
  const traits = Array.isArray(r.traits) ? cleanTraits(r.traits.filter((t): t is string => typeof t === 'string')) : [];
  const savedAt = typeof r.savedAt === 'string' && !Number.isNaN(Date.parse(r.savedAt)) ? r.savedAt : '';
  return savedAt ? { traits, savedAt } : EMPTY_LOOK_FOR;
}

/** The newer of two copies (a clear counts: it is newer than what it cleared). */
export function mergeLookFor(a: LookFor, b: LookFor): LookFor {
  if (!a.savedAt) return b;
  if (!b.savedAt) return a;
  return Date.parse(b.savedAt) > Date.parse(a.savedAt) ? b : a;
}

export const sameLookFor = (a: LookFor, b: LookFor) => a.savedAt === b.savedAt && a.traits.join() === b.traits.join();
export const sameTraits = (a: readonly string[], b: readonly string[]) => cleanTraits(a).join() === cleanTraits(b).join();

/** A new copy saying you chose these traits now. */
export const lookForOf = (traits: readonly string[], now = new Date()): LookFor => ({ traits: cleanTraits(traits), savedAt: now.toISOString() });

/** "Growing strongly, Hard to copy and Founders own a lot". */
export function lookForLine(labels: readonly string[]): string {
  return labels.length < 2 ? labels.join('') : `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}`;
}

// --- this device ---------------------------------------------------------------------------------------------

const KEY = 'hb.find.lookFor';
let cache: LookFor | null = null;
const listeners = new Set<() => void>();

export function readLookFor(): LookFor {
  if (!cache) cache = cleanLookFor(storage.get<unknown>(KEY, null));
  return cache;
}

export function writeLookFor(v: LookFor) {
  cache = v;
  storage.set(KEY, v);
  listeners.forEach((l) => l());
}

/** Save these traits as what you look for (an empty list clears it). */
export const saveLookFor = (traits: readonly string[]) => writeLookFor(lookForOf(traits));

export function onLookForChange(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useLookFor(): LookFor {
  return useSyncExternalStore(onLookForChange, readLookFor);
}

/** Tests only: forget the in-memory copy. */
export const resetLookForCache = () => { cache = null; };
