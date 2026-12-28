/** Research comes once a day: after two days with nothing, at least one answer didn't come. */
export const LATE_AFTER_DAYS = 2;

/** Has something you asked for at `since` (ISO) been due for a while? Without a readable date nothing is claimed. */
export const isLate = (since: string, now: Date = new Date()) => now.getTime() - Date.parse(since) >= LATE_AFTER_DAYS * 864e5;
