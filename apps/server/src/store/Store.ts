import type { Holding, Report, Settings } from '@hb/shared';
import type { PushSubscription } from 'web-push';

export interface Focus {
  reportId: string;
  ticker: string;
}

export interface DbShape {
  reports: Report[];
  holdings: Holding[];
  settings: Settings;
  /** Report shown on Today (new pick or the stock under deep dive). */
  todayReportId: string | null;
  focus: Focus | null;
  subscriptions: PushSubscription[];
  /** ISO date (YYYY-MM-DD) of the last finished research run, to avoid duplicates. */
  lastResearchDate: string | null;
}

/**
 * Persistence boundary. The default implementation is a JSON file,
 * which is plenty for a single portfolio; swap in Postgres by
 * implementing this interface.
 */
export interface Store {
  read(): Promise<DbShape>;
  /** Atomically read-modify-write. */
  update<T>(fn: (db: DbShape) => T | Promise<T>): Promise<T>;
}
