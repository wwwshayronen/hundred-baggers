import { useState } from 'react';
import type { Report } from '@hb/shared';
import { api, invalidate } from '../../api/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { DecideSheet } from './DecideSheet.tsx';

const DONE: Record<string, string> = {
  added: 'In your portfolio',
  watchlist: 'On your watchlist',
  passed: 'You passed on this one',
};

/** The four choices after reading a report. */
export function DecisionBar({ report }: { report: Report }) {
  const [adding, setAdding] = useState(false);
  const toast = useToast();

  const decide = async (action: 'keep-researching' | 'watchlist' | 'pass') => {
    await api.decide(report.id, { action });
    invalidate('today', 'reports', `report:${report.id}`);
    toast(
      action === 'keep-researching'
        ? `Tomorrow you get a deep dive on ${report.ticker} instead of a new pick`
        : action === 'watchlist' ? 'Saved to watchlist' : 'Passed — Claude finds a new one tomorrow',
    );
  };

  if (DONE[report.status]) {
    return <div className="card tight row" style={{ justifyContent: 'center' }}><Icon name="check" /> {DONE[report.status]}</div>;
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      <button className="btn primary block" onClick={() => setAdding(true)}><Icon name="plus" /> Add to my 10</button>
      <button className="btn block" onClick={() => decide('keep-researching')} disabled={report.status === 'researching'}>
        <Icon name="layers" />
        {report.status === 'researching' ? 'Claude keeps researching tomorrow' : 'Not sure yet — keep researching'}
      </button>
      <div className="row">
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => decide('watchlist')}>Watchlist</button>
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => decide('pass')}>Pass</button>
      </div>
      <DecideSheet report={report} open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
