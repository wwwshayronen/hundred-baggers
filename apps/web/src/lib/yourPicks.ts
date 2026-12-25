import { DEFAULT_GROUP } from '@hb/shared';

/**
 * Which researched companies were picked for *you*. Research is shared, so History also holds picks from before you
 * joined and picks for people with other filters: fine to read, but they never wait on your call.
 */

/** One day of shared research: which filter groups each pick was made for. */
export interface SharedDay { date: string; picks: { reportId: string; groups: string[] }[] }

export interface YourPicksInput {
  /** Pick ids from your own days (written by the server when it delivers a pick). */
  own: readonly (string | null | undefined)[];
  shared: readonly SharedDay[];
  /** You use the default filters, so a pick made for "default" was made for you. */
  defaultFilters: boolean;
  /** The day you joined (YYYY-MM-DD), if known. */
  joined: string | null;
}

/**
 * Your own days, plus picks for your (default) filters since you joined that never got a day of their own:
 * from Dec 8, 2026 the research was tagged "default" and the server delivered it to nobody.
 */
export function picksForYou({ own, shared, defaultFilters, joined }: YourPicksInput): Set<string> {
  const ids = new Set(own.filter((id): id is string => !!id));
  if (defaultFilters && joined) {
    for (const day of shared) {
      if (day.date < joined) continue;
      for (const p of day.picks) if (p.groups.includes(DEFAULT_GROUP)) ids.add(p.reportId);
    }
  }
  return ids;
}

/** A timestamp as the viewer's own calendar day (YYYY-MM-DD), or null if it isn't one. */
export function localDay(at: string | undefined): string | null {
  const d = new Date(at ?? NaN);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
