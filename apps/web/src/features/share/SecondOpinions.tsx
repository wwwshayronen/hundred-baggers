import { useState } from 'react';
import type { Report } from '@hb/shared';
import { agoText } from '../../lib/lookBack.ts';
import { leanOf, talkSentence, type Talk } from '../../lib/talks.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { TalkItOverSheet } from './TalkItOver.tsx';
import { TalkNoteSheet } from './TalkNote.tsx';
import { setAsked, useTalks } from './useTalks.ts';

function Opinion({ t }: { t: Talk }) {
  return (
    <>
      <span className="talk-op-head"><span className={`dot ${leanOf(t.lean).tone}`} aria-hidden="true" /><b>{talkSentence(t)}</b><span className="faint">{agoText(t.at)}</span></span>
      {t.words && <q>{t.words}</q>}
    </>
  );
}

/** How many answers show before "Show all". */
const SHOWN = 2;

/**
 * In "Your call": what people you trust said about this stock, or — once you've sent it — a place to note their answer.
 */
export function SecondOpinions({ report }: { report: Report }) {
  const mine = useTalks()?.[report.id];
  const toast = useToast();
  const [note, setNote] = useState<{ talk?: Talk } | null>(null);
  const [all, setAll] = useState(false);
  const talks = mine?.talks ?? [];
  const shown = all ? talks : talks.slice(0, SHOWN);
  const stop = () => setAsked(report, null).catch((e: Error) => toast(e.message));

  return (
    <>
      {mine?.askedAt && (
        <div className="talk-wait">
          <p><b>What did they say?</b> <span className="muted">You sent {report.ticker} to someone {agoText(mine.askedAt)}.</span></p>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn small talk-tap" onClick={() => setNote({})}>Note their answer</button>
            <button className="btn small ghost talk-tap" onClick={stop}>No answer</button>
          </div>
        </div>
      )}
      {talks.length > 0 && (
        <section className="talk-ops" aria-label="Second opinions">
          <div className="spread">
            <h4 className="eyebrow" style={{ margin: 0 }}>Second opinions</h4>
            {!mine?.askedAt && <button className="btn small ghost talk-tap" onClick={() => setNote({})} aria-label="Add another opinion"><Icon name="plus" size={14} /> Add</button>}
          </div>
          <ul role="list">
            {shown.map((t) => (
              <li key={t.id}>
                <div><Opinion t={t} /></div>
                <button className="btn small ghost talk-tap" onClick={() => setNote({ talk: t })} aria-label={`Edit: ${talkSentence(t)}`}>Edit</button>
              </li>
            ))}
          </ul>
          {talks.length > SHOWN && <button className="btn small ghost talk-tap" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show less' : `Show all ${talks.length}`}</button>}
        </section>
      )}
      {note && <TalkNoteSheet stock={report} talk={note.talk} onClose={() => setNote(null)} />}
    </>
  );
}

/** Under Today's choices while you haven't decided: a way to ask someone first (the report has it in its header). */
export function TalkFirst({ report }: { report: Report }) {
  const book = useTalks();
  const [open, setOpen] = useState(false);
  const undecided = report.status === 'new' || report.status === 'researching';
  if (!open && (!book || book[report.id] || !undecided)) return null;
  return (
    <>
      <button className="btn ghost block talk-offer" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="share" size={16} /> Talk it over with someone first
      </button>
      {open && <TalkItOverSheet report={report} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Inside the Add / Watchlist / Pass sheets: the latest answer, right where you decide. Nothing without one. */
export function OpinionReminder({ reportId, buying = false }: { reportId: string; buying?: boolean }) {
  const talks = useTalks()?.[reportId]?.talks ?? [];
  if (!talks.length) return null;
  // When buying, a doubt matters more than the newest cheer.
  const t = (buying && talks.find((x) => x.lean === 'against')) || talks[0]!;
  return (
    <section className="future-notes talk-reminder" aria-label="A second opinion you asked for">
      <Opinion t={t} />
      {buying && t.lean === 'against' && <p className="muted">Can you answer that? If not, waiting costs nothing.</p>}
      {talks.length > 1 && <p className="faint">{talks.length - 1} more on the report</p>}
    </section>
  );
}
