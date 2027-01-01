import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href, useBackLayer } from '../../app/router.ts';
import { checkLine, researchLine, type HoldingLine } from '../../lib/holdingNow.ts';
import { keptList, keptSummary } from '../../lib/sellCheck.ts';
import { beforeLine } from '../../lib/preBuy.ts';
import { heldFor } from '../../lib/thesis.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { ThesisField } from '../decide/ThesisField.tsx';
import { FileEntry } from '../report/YourFile.tsx';
import { StoryCheckCard, checkDraft } from './StoryCheckCard.tsx';

/**
 * One stock in your 10. It opens on what you came for: why you own it, where its check-up stands, what the research
 * added, and what you can do. The check-up itself is a second page of the same sheet (`startAtCheck` opens there).
 */
export function HoldingSheet({ holding, startAtCheck = false, onClose }: {
  holding: PortfolioItem | null; startAtCheck?: boolean; onClose: () => void;
}) {
  return (
    <Sheet open={!!holding} onClose={onClose} title={holding ? `${holding.ticker} · ${holding.name}` : ''}>
      {holding && <HoldingBody key={holding.slot} holding={holding} startAtCheck={startAtCheck} onClose={onClose} />}
    </Sheet>
  );
}

function HoldingBody({ holding: h, startAtCheck, onClose }: { holding: PortfolioItem; startAtCheck: boolean; onClose: () => void }) {
  const { data: report, error, reload } = useResource(`report:${h.reportId}`, () => api.report(h.reportId));
  const [checking, setChecking] = useState(startAtCheck);
  const bodyRef = useRef<HTMLDivElement>(null);
  const turned = useRef(false);
  const turn = (to: boolean) => { turned.current = true; setChecking(to); };
  // The phone's Back: from the check-up to the page you opened it from (a link straight to it closes the sheet).
  useBackLayer(checking && turned.current, () => turn(false));
  // The other page starts at its top, with the keyboard on the way back (or on the row you came from).
  useEffect(() => {
    if (!turned.current) return;
    const el = bodyRef.current;
    el?.closest('.sheet')?.scrollTo({ top: 0 });
    el?.querySelector<HTMLElement>(checking ? '.hold-back' : '[data-act="check"]')?.focus({ preventScroll: true });
  }, [checking]);

  const failed = !report && error && error.name !== 'NotFoundError' ? error : null;
  const hasCheck = !!report && report.mustGoRight.length + report.killSwitches.length > 0;

  if (checking && (hasCheck || failed || (!report && !error))) return (
    <div className="stack" style={{ gap: 12 }} ref={bodyRef}>
      <button type="button" className="hold-back" onClick={() => turn(false)}><Icon name="back" size={18} /> Back to {h.ticker}</button>
      {hasCheck ? <StoryCheckCard holding={h} report={report} />
        : failed ? <LoadError what="the story check" error={failed} onRetry={reload} />
        : <div className="skeleton" style={{ height: 320 }} aria-label="Loading the check-up" />}
    </div>
  );

  const check = hasCheck ? checkLine(h, report, checkDraft(h, report)) : null;
  const research = report ? researchLine(h, report) : null;
  const kept = h.kept?.length ?? 0;
  return (
    <div className="stack" style={{ gap: 12 }} ref={bodyRef}>
      <div>
        <p className="muted" style={{ fontSize: 13 }}>
          Held for <b className="num">{heldFor(h.addedAt)}</b>{h.fitScore !== null && <> · 100× fit <b className="num">{h.fitScore.toFixed(1)}</b></>}
        </p>
        {(h.oneLiner || h.sector) && <p className="hold-what">{h.oneLiner || h.sector}</p>}
      </div>

      <Reason holding={h} report={report} />

      <div className="hold-acts">
        {check && (
          <button type="button" className="sell-link" data-act="check" onClick={() => turn(true)}>
            <span className={`tip-entry-icon${check.tone === 'due' ? ' due' : ''}`} aria-hidden="true"><Icon name="calendar" size={18} /></span>
            <span style={{ flex: 1, minWidth: 0 }}><b>Is the story still true?</b><Line {...check} /></span>
            <Icon name="chevron" size={16} />
          </button>
        )}
        {!report && !error && <div className="skeleton" style={{ height: 56 }} aria-hidden="true" />}
        <a className="sell-link" href={href({ name: 'report', id: h.reportId })} onClick={onClose}>
          <span className="tip-entry-icon" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}><b>Open the research</b>{research && <Line {...research} />}</span>
          <Icon name="chevron" size={16} />
        </a>
        <FileEntry report={report} onClick={onClose} />
        <a className="sell-link" href={href({ name: 'sell', slot: h.slot })} onClick={onClose}>
          <span className="tip-entry-icon" aria-hidden="true"><Icon name="exit" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>Thinking of selling?</b>
            <span className="faint">{kept ? `A calm check first · kept ${kept === 1 ? 'once' : kept === 2 ? 'twice' : `${kept} times`} before` : 'A calm check first'}</span>
          </span>
          <Icon name="chevron" size={16} />
        </a>
      </div>

      {failed && <LoadError what="the story check" error={failed} onRetry={reload} />}

      <KeptMoments holding={h} />
    </div>
  );
}

function Line({ text, tone }: HoldingLine) {
  return <span className={`hold-line tone-${tone}`}>{text}</span>;
}

/** Your own reasons, short until you ask for the rest; editable at any time. */
function Reason({ holding: h, report }: { holding: PortfolioItem; report: Report | undefined }) {
  const [note, setNote] = useState(h.note);
  const [editing, setEditing] = useState(false);
  const [all, setAll] = useState(false);
  const [cut, setCut] = useState(false);
  const [busy, setBusy] = useState(false);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const toast = useToast();
  const before = beforeLine(h.before);
  useEffect(() => setNote(h.note), [h.note]);
  // Offer the rest only when some of it is really hidden, at whatever width and text size this is.
  useLayoutEffect(() => {
    const el = noteRef.current;
    if (!el || all) return;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [h.note, editing, all]);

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
    <section className="card tight" aria-labelledby="why-head">
      <div className="spread">
        <h3 id="why-head" className="eyebrow">Why you bought it</h3>
        {!editing && h.note && (
          <div className="hold-why-actions">
            {(cut || all || before) && <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Less' : 'More'}<span className="sr-only"> on why you bought it</span></button>}
            <button type="button" onClick={() => setEditing(true)} aria-label="Edit why you bought it">Edit</button>
          </div>
        )}
      </div>
      {editing ? (
        <div className="stack" style={{ gap: 10, marginTop: 6 }}>
          <ThesisField id="holding-note" label="In your words" report={report} value={note} onChange={setNote} autoFocus />
          <div className="row" style={{ display: 'flex', gap: 8 }}>
            <button className="btn ghost" style={{ flex: 1 }} onClick={() => { setNote(h.note); setEditing(false); }}>Cancel</button>
            <button className="btn primary" style={{ flex: 1 }} onClick={save} disabled={busy}>Save</button>
          </div>
        </div>
      ) : h.note ? (
        <p ref={noteRef} className={`hold-note${all ? '' : ' short'}`}>{h.note}</p>
      ) : (
        <div className="stack" style={{ gap: 10, marginTop: 6 }}>
          <p className="muted" style={{ fontSize: 14 }}>Not written down yet. A few words now help you stay calm, or sell for the right reason, when the price swings.</p>
          <button className="btn block" onClick={() => setEditing(true)}><Icon name="plus" size={18} /> Write down my reasons</button>
        </div>
      )}
      {!editing && before && (all || !h.note) && <p className="faint before-line">{before}</p>}
    </section>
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
