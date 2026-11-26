import type { Holding, Report, ReportStatus, Settings, TodayPayload } from '@hb/shared';

export interface ReportSummary {
  id: string;
  createdAt: string;
  ticker: string;
  name: string;
  oneLiner: string;
  fitScore: number;
  status: ReportStatus;
  days: number;
}

export type PortfolioItem = Holding & { fitScore: number | null; oneLiner: string };

export type Decision =
  | { action: 'add'; replaceSlot?: number; note?: string }
  | { action: 'keep-researching' }
  | { action: 'watchlist' }
  | { action: 'pass' };

/** Everything the UI needs from a backend; implemented by the HTTP client and the demo. */
export interface Api {
  today(): Promise<TodayPayload>;
  reports(): Promise<ReportSummary[]>;
  report(id: string): Promise<Report>;
  decide(id: string, d: Decision): Promise<void>;
  portfolio(): Promise<PortfolioItem[]>;
  removeHolding(slot: number): Promise<void>;
  settings(): Promise<Settings>;
  saveSettings(patch: Partial<Settings>): Promise<Settings>;
  pushKey(): Promise<{ key: string; enabled: boolean }>;
  subscribe(sub: PushSubscriptionJSON): Promise<void>;
  testPush(): Promise<void>;
  runResearch(): Promise<void>;
}
