import { useEffect, useState } from 'react';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { keptList, keptSummary } from '../../lib/sellCheck.ts';
import { beforeLine } from '../../lib/preBuy.ts';
import { heldFor } from '../../lib/thesis.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { ThesisField } from '../decide/ThesisField.tsx';
import { FileEntry } from '../report/YourFile.tsx';
import { StoryCheckCard } from './StoryCheckCard.tsx';

/**
 * Check-up for one holding: your own reasons for buying (editable at any time),
 * and a quarterly "is the story still true?" check-up against the research's lists.
 */
export function HoldingSheet({ holding, onClose }: {
  holding: PortfolioItem | null; onClose: () => void;
}) {
  return (
    <Sheet open={!!holding} onClose={onClose} title={holding ? `${holding.ticker} · ${holding.name}` : ''}>
      {holding && <HoldingBody key={holding.slot} holding={holding} onClose={onClose} />}
    </Sheet>
  );
}

function HoldingBody({ holding: h, onClose }: { holding: PortfolioItem; onClose: () => void }) {
  const { data: report, error, reload } = useResource(`report:${h.reportId}`, () => api.report(h.reportId));
  const [note, setNote] = useState(h.note);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => setNote(h.note), [h.note]);

  const save = async () => {
    setBusy(true);
    try {
      await api.updateHoldingNote(h.slot, note.trim());
      invalidate('portfolio');
      setEditing(false);
      toast('Your reasons are saved');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="muted" style={{ fontSize: 13 }}>
        Held for <b className="num">{heldFor(h.addedAt)}</b>{h.fitScore !== null && <> · 100× fit <b className="num">{h.fitScore.toFixed(1)}</b></>}
      </div>
      {h.sector && <div className="faint" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h.sector}</div>}
      {h.oneLiner && <p className="body">{h.oneLiner}</p>}

      <section className="card tight" aria-labelledby="why-head">
        <div className="spread" style={{ marginBottom: 6 }}>
          <h3 id="why-head" className="eyebrow">Why you bought it</h3>
          {!editing && h.note && (
            <button className="btn small ghost" style={{ minHeight: 44 }} onClick={() => setEditing(true)} aria-label="Edit why you bought it">Edit</button>
          )}
        </div>
        {editing ? (
          <div className="stack" style={{ gap: 10 }}>
            <ThesisField id="holding-note" label="In your words" report={report} value={note} onChange={setNote} autoFocus />
            <div className="row" style={{ display: 'flex', gap: 8 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => { setNote(h.note); setEditing(false); }}>Cancel</button>
              <button className="btn primary" style={{ flex: 1 }} onClick={save} disabled={busy}>Save</button>
            </div>
          </div>
        ) : h.note ? (
          <p style={{ whiteSpace: 'pre-wrap' }}>{h.note}</p>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            <p className="muted" style={{ fontSize: 14 }}>
              You haven’t written down why you own this yet. A few words now make it much easier to stay calm — or to sell for the right reason — when the price swings.
            </p>
            <button className="btn block" onClick={() => setEditing(true)}><Icon name="plus" size={18} /> Write down my reasons</button>
          </div>
        )}
        {!editing && beforeLine(h.before) && <p className="faint before-line">{beforeLine(h.before)}</p>}
      </section>

      {report && (report.mustGoRight.length > 0 || report.killSwitches.length > 0) && (
        <StoryCheckCard holding={h} report={report} />
      )}

      {!report && error && error.name !== 'NotFoundError' && <LoadError what="the story check" error={error} onRetry={reload} />}

      <KeptMoments holding={h} />

      <FileEntry report={report} onClick={onClose} />

      <a className="btn block" href={href({ name: 'report', id: h.reportId })} onClick={onClose}>Open the research</a>
      <a className="btn ghost block" href={href({ name: 'sell', slot: h.slot })} onClick={onClose}>Thinking of selling?</a>
    </div>
  );
}

/** Times you went through "Thinking of selling?" and kept it — a calm record for the next scary day. */
function KeptMoments({ holding: h }: { holding: PortfolioItem }) {
  const summary = keptSummary(h.kept);
  if (!summary) return null;
  return (
    <section className="card tight" aria-labelledby="kept-head">
      <h3 id="kept-head" className="eyebrow">Times you thought about selling</h3>
      <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>{summary}</p>
      <ul className="kept-list">
        {keptList(h.kept).map((k, i) => (
          <li key={i}><span className="kept-when">{k.when}</span><span style={{ flex: 1, minWidth: 0 }}>{k.text}</span><span className="kept-tag">{k.part ? 'Kept some' : 'Kept'}</span></li>
        ))}
      </ul>
    </section>
  );
}
