import { useMemo, useState } from 'react';
import type { Report } from '@hb/shared';
import { buildTake, TAKE_NOTE_MAX, TAKE_QUESTIONS, type TakeQuestion } from '../../lib/talkItOver.ts';
import { soldReasonText } from '../../lib/sellCheck.ts';
import { TalkNoteForm } from './TalkNote.tsx';
import { setAsked } from './useTalks.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';

/** Your own reason, when you've written one — a starting point for "why I'm looking at it". Never a sell reason. */
const startingNote = (r: Report) => (r.decisionNote && !r.sold ? r.decisionNote : '');

/**
 * "Talk it over" — send a balanced take on a pick to someone you trust before you decide.
 * The preview is exactly what they'll get; nothing is sent until you choose Share or Copy.
 */
export function TalkItOverButton({ report }: { report: Report }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn small" style={{ minHeight: 44 }} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="share" size={16} /> Talk it over
      </button>
      {open && <TalkItOverSheet report={report} onClose={() => setOpen(false)} />}
    </>
  );
}

export function TalkItOverSheet({ report, onClose }: { report: Report; onClose: () => void }) {
  const toast = useToast();
  const [noting, setNoting] = useState(false);
  // Best effort: a failed reminder must never get in the way of sending.
  const sent = () => { setAsked(report, new Date().toISOString()).catch(() => undefined); };
  const [note, setNote] = useState(() => startingNote(report).slice(0, TAKE_NOTE_MAX));
  const [question, setQuestion] = useState<TakeQuestion | null>('worry');
  const take = useMemo(() => buildTake(report, { note, question }), [report, note, question]);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async (quiet = false) => {
    try {
      await navigator.clipboard.writeText(take.text);
      sent();
      if (!quiet) toast('Copied — paste it into a message');
      return true;
    } catch {
      toast('Copy failed — your browser blocked the clipboard');
      return false;
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: `${report.ticker}: a balanced take`, text: take.text });
      sent();
      toast('Shared — when they answer, note it under Your call');
      onClose();
    } catch (e) {
      // Closing the share sheet isn't an error; anything else falls back to copying.
      if ((e as DOMException)?.name !== 'AbortError' && (await copy(true))) toast('Couldn’t open sharing — copied it instead');
    }
  };

  if (noting) {
    return (
      <Sheet open onClose={onClose} title={`What they said about ${report.ticker}`}>
        <TalkNoteForm stock={report} onDone={onClose} />
      </Sheet>
    );
  }

  return (
    <Sheet open onClose={onClose} title="Talk it over">
      <div className="stack talk">
        <p className="muted" style={{ margin: 0 }}>
          Before you put money in, ask someone you trust. This sends both sides — not just the exciting part.
        </p>

        <div className="field">
          <label htmlFor="talk-note">Your line <span className="faint">(optional)</span></label>
          <textarea id="talk-note" className="input" rows={2} maxLength={TAKE_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={`Why ${report.ticker} caught your eye, in your own words`} style={{ minHeight: 64 }} />
          {report.sold && report.decisionNote && <span className="faint" style={{ fontSize: 12 }}>Your sell reason stays private: {soldReasonText(report.decisionNote)}</span>}
        </div>

        <div className="field">
          <span className="label" id="talk-q">Ask them</span>
          <div className="talk-questions" role="group" aria-labelledby="talk-q">
            {TAKE_QUESTIONS.map((q) => (
              <button key={q.id} type="button" className="chip select" aria-pressed={question === q.id}
                onClick={() => setQuestion((cur) => (cur === q.id ? null : q.id))}>{q.label}</button>
            ))}
          </div>
        </div>

        <figure className="talk-preview" aria-labelledby="talk-preview-cap">
          <figcaption id="talk-preview-cap" className="eyebrow">What they’ll get</figcaption>
          {take.note && <p className="talk-note">“{take.note}”</p>}
          <div>
            <strong>{take.title}</strong>
            <p className="muted talk-one">{report.oneLiner.replace(/\*\*|__|`/g, '')}</p>
          </div>
          <p className="talk-fit">100× fit <b className="num">{take.fit.score}</b>/10 · {take.fit.band.toLowerCase()}</p>
          {take.reasons.length > 0 ? (
            <div className="talk-sides">
              <div>
                <h4 className="talk-h good">Why it could win</h4>
                <ul>{take.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              <div>
                <h4 className="talk-h bad">Why it could go wrong</h4>
                <ul>{take.risks.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            </div>
          ) : <p className="muted">The research doesn’t list both sides yet — worth reading the full report first.</p>}
          {take.rethink && <p className="talk-small"><span className="muted">Claude would rethink it if:</span> {take.rethink}</p>}
          {take.question && <p className="talk-ask">{take.question}</p>}
          <p className="faint talk-small">{take.asOf}. {take.footer}</p>
        </figure>

        <div className="stack" style={{ gap: 8 }}>
          {canShare
            ? <>
                <button className="btn primary block" onClick={share}><Icon name="share" size={18} /> Share</button>
                <button className="btn ghost block" onClick={() => copy()}><Icon name="copy" size={18} /> Copy text</button>
              </>
            : <button className="btn primary block" onClick={() => copy()}><Icon name="copy" size={18} /> Copy text</button>}
          <p className="faint" style={{ fontSize: 12, margin: 0, textAlign: 'center' }}>Only what’s shown above is shared. Your other calls and notes stay private.</p>
          <button className="btn ghost block" onClick={() => setNoting(true)}>Already asked? Note what they said</button>
        </div>
      </div>
    </Sheet>
  );
}
