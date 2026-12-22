/**
 * What to say when something can't be loaded or saved. The one rule: a failed load must never look like an
 * empty account ("0 of 10", "no research yet") — it says what couldn't load, that nothing is lost, and what to do.
 */

/** The phone has no connection (or the only copy we could reach was an empty saved one). */
export class OfflineError extends Error {
  constructor(message = 'You’re offline') { super(message); this.name = 'OfflineError'; }
}

/** It loaded fine, and it isn't there: trying again won't help. */
export class NotFoundError extends Error {
  constructor(message: string) { super(message); this.name = 'NotFoundError'; }
}

/** Shown when a save is refused because there's no connection. */
export const OFFLINE_SAVE = 'You’re offline, so this isn’t saved. Try again once you’re connected.';

export type LoadProblem = 'offline' | 'missing' | 'failed';

export function loadProblem(error: Error, online: boolean): LoadProblem {
  if (error.name === 'NotFoundError') return 'missing';
  // Firestore's own wording when a document was never saved on this phone.
  if (!online || error.name === 'OfflineError' || /client is offline/i.test(error.message)) return 'offline';
  return 'failed';
}

export interface LoadErrorCopy { title: string; body: string; canRetry: boolean }

/** `what`: "your 10", "today’s research"…; `safe`: what the reader might fear is gone ("Your stocks and notes are safe"). */
export function loadErrorCopy(what: string, error: Error, online: boolean, safe?: string): LoadErrorCopy {
  const problem = loadProblem(error, online);
  if (problem === 'missing') return { title: error.message, body: 'It may have been moved or removed.', canRetry: false };
  const reassure = safe ? `${safe} — ` : '';
  const why = problem === 'offline'
    ? 'you’re offline. This loads by itself once you’re connected.'
    : 'we just can’t reach it right now. Check your connection, or try again in a minute.';
  const body = `${reassure}${why}`;
  return { title: `Couldn’t load ${what}`, body: body[0]!.toUpperCase() + body.slice(1), canRetry: true };
}

/**
 * Offline, the database answers a list with whatever this phone has saved — and with an empty list when it has
 * nothing. Empty *and* only from the phone means "we don't know", not "you have none".
 */
export function knownList<T>(snap: { empty: boolean; docs: T[]; metadata: { fromCache: boolean } }): T[] {
  if (snap.empty && snap.metadata.fromCache) throw new OfflineError();
  return snap.docs;
}
