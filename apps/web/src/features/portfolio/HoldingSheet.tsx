import { useEffect, useState } from 'react';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { heldFor } from '../../lib/thesis.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { ThesisField } from '../decide/ThesisField.tsx';

/**
 * Check-up for one holding: your own reasons for buying (editable at any time),
 * and the research's "must go right" / "rethink if" lists to hold them against.
 */
export function HoldingSheet({ holding, onClose, onRemove }: {
  holding: PortfolioItem | null; onClose: () => void; onRemove: (h: PortfolioItem) => void;
}) {
  return (
    <Sheet open={!!holding} onClose={onClose} title={holding ? `${holding.ticker} · ${holding.name}` : ''}>
      {holding && <HoldingBody key={holding.slot} holding={holding} onClose={onClose} onRemove={onRemove} />}
    </Sheet>
  );
}

function HoldingBody({ holding: h, onClose, onRemove }: { holding: PortfolioItem; onClose: () => void; onRemove: (h: PortfolioItem) => void }) {
  const { data: report } = useResource(`report:${h.reportId}`, () => api.report(h.reportId));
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
      </section>

      {report && (report.mustGoRight.length > 0 || report.killSwitches.length > 0) && (
        <section className="card tight">
          <h3 className="title-m">Is the story still true?</h3>
          <p className="muted" style={{ fontSize: 13, marginBottom: 4 }}>Check these every few months — not the price every day.</p>
          <CheckList title="Needs to keep happening" items={report.mustGoRight} tone="ok" icon="question" />
          <CheckList title="Rethink if this happens" items={report.killSwitches} tone="bad" icon="bell" />
        </section>
      )}

      <a className="btn block" href={href({ name: 'report', id: h.reportId })} onClick={onClose}>Open the research</a>
      <button className="btn ghost block bad" onClick={() => onRemove(h)}><Icon name="trash" size={18} /> Remove from my 10</button>
    </div>
  );
}

function CheckList({ title, items, tone, icon }: { title: string; items: string[]; tone: 'ok' | 'bad'; icon: IconName }) {
  if (!items.length) return null;
  return (
    <div style={{ marginTop: 10 }}>
      <div className="faint" style={{ fontSize: 12, fontWeight: 600 }}>{title}</div>
      {items.map((t, i) => (
        <div key={i} className="check" style={{ padding: '10px 0' }}>
          <span className="check-icon" style={{ background: `var(--${tone}-soft)`, color: `var(--${tone})` }}><Icon name={icon} size={15} strokeWidth={2.2} /></span>
          <p style={{ fontSize: 14 }}>{t}</p>
        </div>
      ))}
    </div>
  );
}
