const KEY = 'hb.freshStartAt';
const GAP = 60_000;

/** May the app start itself again now? Not if it just did: then the new files are missing too, and it would loop. */
export const mayRestart = (last: string | null, now: number): boolean => {
  const at = Number(last);
  return !at || now - at > GAP || at > now;
};

/**
 * Starts the app again on the same screen, at most once a minute. False when it won't (just did, or this browser
 * can't remember that it did), so the caller can say what's wrong instead.
 */
export function reloadOnce(): boolean {
  try {
    if (!mayRestart(sessionStorage.getItem(KEY), Date.now())) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}
