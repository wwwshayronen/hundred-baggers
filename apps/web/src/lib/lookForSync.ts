import type { Api } from '../api/types.ts';
import { EMPTY_LOOK_FOR, cleanLookFor, mergeLookFor, onLookForChange, readLookFor, sameLookFor, writeLookFor, type LookFor } from './lookFor.ts';
import { storage } from './storage.ts';

/** Which account this device's "What you look for" was last synced with. */
const OWNER_KEY = 'hb.find.lookFor.owner';

/**
 * Keep "What you look for" in the signed-in account (`users/{uid}/find/lookFor`), so every device shows the same
 * match on reports and Today's pick. This device stays the source for reading; the account is read at sign-in and
 * before every save, and the newer copy wins.
 *
 * - Traits saved before signing in join the first account that signs in.
 * - If a *different* account signs in on this device, its own choice replaces this one (or none).
 * - A failed save keeps the device copy and is retried on the next change or sign-in.
 */
export function startLookForSync(api: Pick<Api, 'lookFor' | 'saveLookFor'>, uid: string): () => void {
  let alive = true;
  let ready = false;
  let busy = false;
  let again = false;

  const sync = async () => {
    if (!alive || !ready) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const remote = cleanLookFor(await api.lookFor());
      if (!alive) return;
      const merged = mergeLookFor(remote, readLookFor());
      if (merged.savedAt && !sameLookFor(merged, remote)) await api.saveLookFor(merged);
      if (alive && !sameLookFor(merged, readLookFor())) writeLookFor(merged);
    } catch {
      /* offline or signed out — keep the device copy; try again on the next change */
    } finally {
      busy = false;
    }
    if (again && alive) { again = false; void sync(); }
  };

  void (async () => {
    const owner = storage.get<unknown>(OWNER_KEY, null);
    if (owner !== null && owner !== uid) {
      // Someone else's choice on this device: start from this account's own.
      let fromAccount: LookFor;
      try { fromAccount = cleanLookFor(await api.lookFor()); } catch { return; }
      if (!alive) return;
      writeLookFor(fromAccount.savedAt ? fromAccount : EMPTY_LOOK_FOR);
    }
    if (!alive) return;
    storage.set(OWNER_KEY, uid);
    ready = true;
    await sync();
  })();

  const off = onLookForChange(() => void sync());
  return () => { alive = false; off(); };
}
