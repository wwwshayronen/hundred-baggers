import type { Api } from '../api/types.ts';
import { cleanWords, wordsEmpty, mergeWords, onWordsChange, readWords, sameWords, writeWords, type WordsProgress } from './wordsLog.ts';
import { storage } from './storage.ts';

/** Which account this device's looked-up words were last synced with. */
const OWNER_KEY = 'hb.words.owner';

/**
 * Keep "Words you looked up" and "I know this one" in the signed-in account (`users/{uid}/learn/words`), so the
 * research underlines the same words on every device. This device stays the source for reading (instant, works
 * offline); the account is read at sign-in and before every save, and both copies are merged with `mergeWords`.
 *
 * - Words looked up before signing in join the first account that signs in.
 * - If a *different* account signs in on this device, its own words replace these (or none).
 * - A failed save keeps the device copy and is retried on the next look-up or sign-in.
 */
export function startWordsSync(api: Pick<Api, 'wordsProgress' | 'saveWordsProgress'>, uid: string): () => void {
  let alive = true;
  let ready = false;
  let busy = false;
  let again = false;

  const sync = async () => {
    if (!alive || !ready) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const remote = cleanWords(await api.wordsProgress());
      if (!alive) return;
      const merged = mergeWords(remote, readWords());
      if (!sameWords(merged, remote) && !wordsEmpty(merged)) await api.saveWordsProgress(merged);
      if (alive && !sameWords(merged, readWords())) writeWords(merged);
    } catch {
      /* offline or signed out — keep the device copy; try again on the next look-up */
    } finally {
      busy = false;
    }
    if (again && alive) { again = false; void sync(); }
  };

  void (async () => {
    const owner = storage.get<unknown>(OWNER_KEY, null);
    if (owner !== null && owner !== uid) {
      // Someone else's words on this device: start from this account's own.
      let fromAccount: WordsProgress;
      try { fromAccount = cleanWords(await api.wordsProgress()); } catch { return; }
      if (!alive) return;
      writeWords(fromAccount);
    }
    if (!alive) return;
    storage.set(OWNER_KEY, uid);
    ready = true;
    await sync();
  })();

  const off = onWordsChange(() => void sync());
  return () => { alive = false; off(); };
}
