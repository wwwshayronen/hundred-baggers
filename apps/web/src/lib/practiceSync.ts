import type { Api } from '../api/types.ts';
import { cleanPractice, emptyPractice, mergePractice, onPracticeChange, readPractice, samePractice, writePractice, type PracticeProgress } from './practice.ts';
import { storage } from './storage.ts';

/** Which account this device's practice progress was last synced with. */
const OWNER_KEY = 'hb.practice.owner';

/**
 * Keep "Practice with real research" progress in the signed-in account (`users/{uid}/learn/practice`) so rounds,
 * the skills you miss and "today's pick done" follow you across devices. This device stays the source for
 * reading (instant, works offline); the account is read at sign-in and before every save, and both copies are
 * merged with `mergePractice`, so a round played on another device in the meantime is never lost.
 *
 * - Progress made before signing in joins the first account that signs in.
 * - If a *different* account signs in on this device, its own progress replaces this one (or none).
 * - A failed save keeps the device copy and is retried on the next round or sign-in.
 */
export function startPracticeSync(api: Pick<Api, 'practiceProgress' | 'savePracticeProgress'>, uid: string): () => void {
  let alive = true;
  let ready = false;
  let busy = false;
  let again = false;

  const sync = async () => {
    if (!alive || !ready) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const remote = cleanPractice(await api.practiceProgress());
      if (!alive) return;
      const merged = mergePractice(remote, readPractice());
      if (!samePractice(merged, remote) && !emptyPractice(merged)) await api.savePracticeProgress(merged);
      if (alive && !samePractice(merged, readPractice())) writePractice(merged);
    } catch {
      /* offline or signed out — keep the device copy; try again on the next round */
    } finally {
      busy = false;
    }
    if (again && alive) { again = false; void sync(); }
  };

  void (async () => {
    const owner = storage.get<unknown>(OWNER_KEY, null);
    if (owner !== null && owner !== uid) {
      // Someone else's practice on this device: start from this account's own.
      let fromAccount: PracticeProgress;
      try { fromAccount = cleanPractice(await api.practiceProgress()); } catch { return; }
      if (!alive) return;
      writePractice(fromAccount);
    }
    if (!alive) return;
    storage.set(OWNER_KEY, uid);
    ready = true;
    await sync();
  })();

  const off = onPracticeChange(() => void sync());
  return () => { alive = false; off(); };
}
