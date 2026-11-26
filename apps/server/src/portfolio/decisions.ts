import { PORTFOLIO_SIZE, type Holding } from '@hb/shared';
import type { DbShape } from '../store/Store.ts';

export type Decision =
  | { action: 'add'; replaceSlot?: number; note?: string }
  | { action: 'keep-researching' }
  | { action: 'watchlist' }
  | { action: 'pass' };

export class DecisionError extends Error {}

/** Applies the user's decision on a report. Pure over the db snapshot. */
export function applyDecision(db: DbShape, reportId: string, d: Decision): void {
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) throw new DecisionError('Report not found');

  const clearFocus = () => {
    if (db.focus?.reportId === reportId) db.focus = null;
  };

  switch (d.action) {
    case 'keep-researching':
      report.status = 'researching';
      db.focus = { reportId, ticker: report.ticker };
      return;
    case 'watchlist':
    case 'pass':
      report.status = d.action === 'pass' ? 'passed' : 'watchlist';
      clearFocus();
      return;
    case 'add': {
      if (db.holdings.some((h) => h.ticker === report.ticker)) throw new DecisionError('Already in portfolio');
      let slot: number;
      if (d.replaceSlot) {
        const old = db.holdings.find((h) => h.slot === d.replaceSlot);
        if (!old) throw new DecisionError('Nothing in that slot');
        db.holdings = db.holdings.filter((h) => h.slot !== d.replaceSlot);
        const oldReport = db.reports.find((r) => r.id === old.reportId);
        if (oldReport) oldReport.status = 'watchlist';
        slot = d.replaceSlot;
      } else {
        const used = new Set(db.holdings.map((h) => h.slot));
        const free = Array.from({ length: PORTFOLIO_SIZE }, (_, i) => i + 1).find((n) => !used.has(n));
        if (!free) throw new DecisionError('Portfolio is full — choose a holding to replace');
        slot = free;
      }
      const holding: Holding = {
        slot,
        ticker: report.ticker,
        name: report.name,
        reportId,
        addedAt: new Date().toISOString(),
        note: d.note ?? '',
      };
      db.holdings.push(holding);
      db.holdings.sort((a, b) => a.slot - b.slot);
      report.status = 'added';
      clearFocus();
    }
  }
}
