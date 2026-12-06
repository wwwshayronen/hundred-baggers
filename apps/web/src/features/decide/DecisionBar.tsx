import { useState } from 'react';
import type { Report } from '@hb/shared';
import { api, invalidate } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { changeOptions, decidedLine, type SoftCall } from '../../lib/decisionNote.ts';
import { soldLine, soldReasonText } from '../../lib/sellCheck.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { CallSheet } from './CallSheet.tsx';
import { DecideSheet } from './DecideSheet.tsx';

/** The four choices after reading a report — and, once you've decided, your call with a way to change it. */
export function DecisionBar({ report }: { report: Report }) {
  const [adding, setAdding] = useState(false);
  const [call, setCall] = useState<SoftCall | null>(null);
  const toast = useToast();

  const refresh = () => invalidate('today', 'reports', `report:${report.id}`);

  const keepResearching = async () => {
    await api.decide(report.id, { action: 'keep-researching' });
    refresh();
    toast(`Tomorrow you get a deep dive on ${report.ticker} instead of a new pick`);
  };

  const confirmCall = async (c: SoftCall, note: string) => {
    try {
      await api.decide(report.id, { action: c, note: note || undefined });
      refresh();
      setCall(null);
      toast(c === 'watchlist' ? 'Saved to watchlist' : 'Passed — Claude finds a new one tomorrow');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const sheets = (
    <>
      <DecideSheet report={report} open={adding} onClose={() => setAdding(false)} />
      <CallSheet report={report} call={call} onClose={() => setCall(null)} onConfirm={confirmCall} />
    </>
  );

  if (report.status === 'added') {
    return (
      <div className="decided">
        <div className="decided-head"><span className="decided-icon good" aria-hidden><Icon name="check" size={16} /></span> <b>{decidedLine('added', report.decidedAt)}</b></div>
        <a className="btn ghost block" href={href({ name: 'portfolio' })}>See it in My 10 <Icon name="chevron" size={16} /></a>
      </div>
    );
  }

  const options = changeOptions(report.status);
  if (options.length) {
    const watch = report.status === 'watchlist';
    const sold = report.sold;
    return (
      <div className="decided">
        <div className="decided-head">
          <span className={`decided-icon ${sold ? 'sold' : watch ? 'ok' : ''}`} aria-hidden><Icon name={sold ? 'exit' : watch ? 'bell' : 'x'} size={16} /></span>
          <span style={{ minWidth: 0 }}>
            <b>{sold ? soldLine(sold) : decidedLine(report.status, report.decidedAt)}</b>
            {sold && <span className="faint" style={{ display: 'block', fontSize: 13 }}>{watch ? 'Still on your watchlist' : decidedLine(report.status, report.decidedAt)}</span>}
          </span>
        </div>
        {report.decisionNote
          ? <blockquote className="decided-note"><span className="faint">{sold ? 'Why you sold' : 'Your reason'}</span>{sold ? soldReasonText(report.decisionNote) : report.decisionNote}</blockquote>
          : <p className="faint" style={{ fontSize: 13, margin: 0 }}>No reason written down.</p>}
        <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
          Changed your mind? That’s fine — new facts are a good reason to.
        </p>
        {options.includes('add') && (
          <button className="btn primary block" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Add to my 10</button>
        )}
        {options.includes('watchlist') && <button className="btn ghost block" onClick={() => setCall('watchlist')}>Move to watchlist instead</button>}
        {options.includes('pass') && <button className="btn ghost block" onClick={() => setCall('pass')}>Pass instead</button>}
        {sheets}
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      <button className="btn primary block" onClick={() => setAdding(true)}><Icon name="plus" /> Add to my 10</button>
      <button className="btn block" onClick={keepResearching} disabled={report.status === 'researching'}>
        <Icon name="layers" />
        {report.status === 'researching' ? 'Claude keeps researching tomorrow' : 'Not sure yet — keep researching'}
      </button>
      <div className="row">
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => setCall('watchlist')}>Watchlist</button>
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => setCall('pass')}>Pass</button>
      </div>
      {sheets}
    </div>
  );
}
