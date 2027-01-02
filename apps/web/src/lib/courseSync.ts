import type { Api } from '../api/types.ts';
import { storage } from './storage.ts';
import { cleanProgress, mergeProgress, onCourseChange, readProgress, sameProgress, writeProgress, type CourseProgress } from './course.ts';

/** Which account this device's course progress was last synced with. */
const OWNER_KEY = 'hb.course.owner';

/**
 * Keep "The 100-bagger course" progress in the signed-in account so it follows the person
 * across devices. This device stays the source for reading (instant, works offline); the
 * account is pulled once at sign-in and merged in, then every change is pushed.
 *
 * - Progress made before signing in (or in demo mode) joins the first account that signs in.
 * - If a *different* account signs in on this device, its own progress replaces what's here,
 *   so one person's lessons never appear in someone else's account.
 * - A failed save is retried on the next change or the next sign-in; the device copy is kept.
 */
export function startCourseSync(api: Pick<Api, 'courseProgress' | 'saveCourseProgress'>, uid: string): () => void {
  let alive = true;
  let remote: CourseProgress | null = null;
  let pushing = false;

  const push = async () => {
    if (!alive || !remote || pushing) return;
    const local = readProgress();
    const merged = mergeProgress(remote, local);
    if (sameProgress(merged, remote)) return;
    pushing = true;
    try {
      await api.saveCourseProgress(merged);
      remote = merged;
    } catch {
      /* offline or signed out — keep the device copy; try again on the next change */
    } finally {
      pushing = false;
    }
    if (alive && !sameProgress(mergeProgress(remote, readProgress()), remote)) void push();
  };

  void (async () => {
    let fromAccount: CourseProgress;
    try {
      fromAccount = cleanProgress(await api.courseProgress());
    } catch {
      return; // can't reach the account right now; the device copy keeps working
    }
    if (!alive) return;
    const owner = storage.get<unknown>(OWNER_KEY, null);
    const local = owner === null || owner === uid ? readProgress() : {};
    const merged = mergeProgress(fromAccount, local);
    storage.set(OWNER_KEY, uid);
    remote = fromAccount;
    if (!sameProgress(merged, readProgress())) writeProgress(merged);
    await push();
  })();

  const off = onCourseChange(() => void push());
  return () => { alive = false; off(); };
}
