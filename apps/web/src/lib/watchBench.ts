import type { ReportSummary } from '../api/types.ts';
import { emptyLog, type LookBackLog } from './lookBack.ts';
import { lastLook } from './secondLook.ts';
import { soldShort } from './sellCheck.ts';

/**
 * "Your watchlist" on My 10 — the stocks you liked but didn't buy, shown where you'd
 * fill an open slot. Pure logic; PortfolioScreen renders it.
 */

/** After about two months on the list, nudge for a second look: results have usually come out by then. */
export const SECOND_LOOK_DAYS = 60;

const DAY = 864e5;

export interface BenchItem {
  report: ReportSummary;
  /** Whole days since you put it on the watchlist (or since it was researched, for older calls with no date). */
  days: number;
  /** "Watching since today" / "Watching for 3 weeks" / "Watching for 2 months". */
  since: string;
  /** "looked again 3 weeks ago", once you have. */
  looked: string | null;
  /** True when it's been long enough since you put it here, or since you last looked again. */
  secondLook: boolean;
}

/** "today", "1 day", "3 weeks", "2 months". */
export function durationWords(days: number): string {
  if (days < 1) return 'today';
  if (days < 14) return `${days} day${days > 1 ? 's' : ''}`;
  if (days < 45) return `${Math.round(days / 7)} weeks`;
  const m = Math.round(days / 30.44);
  return `${m} month${m > 1 ? 's' : ''}`;
}

/** Watchlisted stocks, best fit first — the ones worth looking at first when a slot opens. */
export function benchItems(list: ReportSummary[], now = Date.now(), log: LookBackLog = emptyLog()): BenchItem[] {
  return list
    .filter((r) => r.status === 'watchlist')
    .map((report) => {
      const from = new Date(report.decidedAt ?? report.createdAt).getTime();
      const days = Number.isNaN(from) ? 0 : Math.max(0, Math.floor((now - from) / DAY));
      const d = durationWords(days);
      const since = report.sold
        ? `${soldShort(report.sold)} · ${days < 1 ? 'today' : `${d} ago`}`
        : days < 1 ? 'Watching since today' : `Watching for ${d}`;
      const look = lastLook(log, report);
      const lookedDays = look ? Math.max(0, Math.floor((now - Date.parse(look.at)) / DAY)) : null;
      const looked = lookedDays === null ? null : `looked again ${lookedDays < 1 ? 'today' : `${durationWords(lookedDays)} ago`}`;
      return { report, days, since, looked, secondLook: Math.min(days, lookedDays ?? days) >= SECOND_LOOK_DAYS };
    })
    .sort((a, b) => b.report.fitScore - a.report.fitScore || a.days - b.days);
}

/** The one plain line under the card's title, depending on open slots and what's on the list. */
export function benchIntro(openSlots: number, count: number): string {
  if (!count) {
    return openSlots
      ? 'Empty for now. When you like a pick but aren’t ready to buy, tap Watchlist — it waits here for a free slot.'
      : 'Empty. Liked a pick but not ready? Tap Watchlist on it and it waits here.';
  }
  if (!openSlots) {
    return 'Your 10 are full. If one of these looks better than a holding, you can swap — but only after its story check, not on a whim.';
  }
  return `You already liked ${count > 1 ? 'these' : 'this one'}. Re-read your reason before waiting for something new.`;
}

/** The single row that stands for every open slot on My 10. `toList` = tapping goes to the watchlist, not today's pick. */
export function openSlotsRow(openSlots: number, benchCount: number, filled: number): { title: string; sub: string; toList: boolean } | null {
  if (openSlots <= 0) return null;
  const title = `${openSlots} open slot${openSlots > 1 ? 's' : ''}`;
  if (benchCount) return { title, sub: `No rush. ${benchCount} wait${benchCount > 1 ? '' : 's'} on your watchlist`, toList: true };
  return { title, sub: filled ? 'No rush. See today’s research' : 'Fill them one at a time, only with companies you understand', toList: false };
}
