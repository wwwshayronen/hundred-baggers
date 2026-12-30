import { useEffect, useState } from 'react';
import type { Report } from '@hb/shared';
import { CALL_REASONS, MAX_NOTE, cleanNote, hasReason, toggleReason, type SoftCall } from '../../lib/decisionNote.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { OpinionReminder } from '../share/SecondOpinions.tsx';
import { FutureNotes } from '../lookback/FutureNotes.tsx';

/**
 * "Watchlist" / "Pass" with an optional one-line reason — so when you look back
 * (History, the report) you see what you thought at the time, not just a label.
 */
export function CallSheet({ report, call, effect, onClose, onConfirm }: {
  report: Pick<Report, 'id' | 'ticker' | 'name'>; call: SoftCall | null; onClose: () => void;
  /** What this call does, in plain words. */
  effect: string;
  onConfirm: (call: SoftCall, note: string) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (call) setNote(''); }, [call]);
  if (!call) return null;
  const watch = call === 'watchlist';

  const save = async () => {
    setBusy(true);
    try { await onConfirm(call, cleanNote(note)); } finally { setBusy(false); }
  };

  return (
    <Sheet open onClose={onClose} title={watch ? `Watch ${report.ticker}` : `Pass on ${report.ticker}`}>
      <div className="stack" style={{ gap: 16 }}>
        <p className="muted" style={{ fontSize: 14, margin: 0 }}>{effect}</p>

        <OpinionReminder reportId={report.id} />

        <FutureNotes moment={watch ? 'wait' : 'pass'} about={report.id} ticker={report.ticker} />

        <div className="field">
          <span id="call-why-label" className="label">{watch ? 'What are you waiting for?' : 'Why not this one?'} <span className="faint">(optional)</span></span>
          <div className="idea-chips" role="group" aria-labelledby="call-why-label">
            {CALL_REASONS[call].map((r) => {
              const on = hasReason(note, r);
              return (
                <button key={r} type="button" className="chip select idea call-reason" aria-pressed={on} onClick={() => setNote(toggleReason(note, r))}>
                  <Icon name={on ? 'check' : 'plus'} size={14} strokeWidth={2.2} /> {r}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field">
          <label htmlFor="call-note">In your own words</label>
          <textarea id="call-note" className="input" rows={2} maxLength={MAX_NOTE} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={watch ? 'e.g. Buy if growth stays above 20% next year' : 'e.g. Too much debt for how little it earns'} />
          <span className="faint" style={{ fontSize: 12 }}>
            {watch
              ? 'In two months My 10 asks if it has happened, and shows you where to look.'
              : `Future you will see this in History — handy when ${report.name} shows up in the news.`}
          </span>
        </div>

        <div className="dig-footer">
          <button className="btn primary block" onClick={save} disabled={busy}>
            <Icon name={watch ? 'bell' : 'x'} size={18} /> {watch ? 'Save to watchlist' : 'Pass on it'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
