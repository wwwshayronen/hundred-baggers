import { useId, useState } from 'react';
import type { DigQuestion, Report } from '@hb/shared';
import { shortDate } from '../../lib/deepDives.ts';
import { lateSince, lateTerms, pauseTerms } from '../../lib/digPause.ts';
import { pendingQuestion, questionText } from '../../lib/digQuestion.ts';
import type { ListenPlace } from '../../lib/listen.ts';
import { askList, type SoFar } from '../../lib/soFar.ts';
import { GradeChip } from '../../ui/GradeChip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { useAskClaude } from '../decide/useAskClaude.ts';
import { useOtherDigs } from '../decide/useOtherDigs.ts';

/**
 * The Deep dives tab before the first dive: the questions a beginner would ask, each with what the research already
 * says about it, and — while you're undecided — a button to have Claude look closer. What asking costs (new picks
 * pause) is said next to the button, so it takes two taps and no surprises.
 */
export function AskClaude({ report, onShow }: { report: Report; onShow: (place: ListenPlace) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const others = useOtherDigs(report.id);
  const ask = useAskClaude(report);
  const id = useId();

  const researching = report.status === 'researching';
  const canAsk = researching || report.status === 'new';
  const pending = pendingQuestion(report);
  const late = lateSince(report);
  const { common, plan } = askList(report);

  const send = async (q: DigQuestion) => {
    setBusy(true);
    try { if (await ask(q)) setOpen(null); } finally { setBusy(false); }
  };

  const row = (key: DigQuestion, q: string, hint: string, known: SoFar | null) => {
    const on = open === key;
    const asked = researching && pending === key;
    return (
      <li key={key}>
        <button type="button" className="ask-row" aria-expanded={on} aria-controls={on ? `${id}-${key}` : undefined} onClick={() => setOpen(on ? null : key)}>
          <span className="ask-q">{q}</span>
          {asked && <span className="chip good">You asked</span>}
          <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
        </button>
        {on && (
          <div className="ask-body" id={`${id}-${key}`}>
            {known ? (
              <>
                <p className="eyebrow">What the research says so far</p>
                {known.graded && (
                  <p className="ask-graded"><span>{known.graded.what}</span> <GradeChip grade={known.graded.grade} text={known.graded.word} /></p>
                )}
                {known.note && <p className="ask-known">{known.note}</p>}
                {known.texts.length ? known.texts.map((t) => <p key={t} className="ask-known">{t}</p>) : <p className="ask-known muted">The report doesn’t cover this yet.</p>}
                {known.more && (
                  <button type="button" className="ask-more" onClick={() => onShow(known.more!.place)}>{known.more.label} <Icon name="chevron" size={14} /></button>
                )}
              </>
            ) : <p className="ask-known">The research names this as something that must happen. It hasn’t been checked since {shortDate(report.createdAt)}.</p>}
            {canAsk && !asked && (
              <>
                <p className="ask-next"><b>A deep dive would look at:</b> {hint}.</p>
                <button type="button" className="btn primary block" disabled={busy} onClick={() => void send(key)}>
                  <Icon name="search" size={18} /> {researching ? 'Ask this instead' : 'Ask Claude to dig in'}
                </button>
                {!researching && <p className="faint ask-terms"><b>New picks pause until you decide.</b> {pauseTerms(report.ticker, others)}</p>}
              </>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="card rise ask" aria-labelledby={`${id}-title`} data-spot="ask">
      <h2 className="title-m" id={`${id}-title`}>{canAsk ? `What are you unsure about?` : `Common questions about ${report.ticker}`}</h2>
      <p className="muted ask-intro">
        {canAsk ? 'Tap a question to see what the research already says. If that isn’t enough, Claude can dig deeper.'
          : 'Tap one to see what the research says. No deep dives were done on this one.'}
      </p>
      {researching && (
        <div className={`ask-waiting${late ? ' late' : ''}`} role="status">
          <Icon name={late ? 'pause' : 'search'} size={18} />
          <p>
            {late ? <><b>This deep dive is late</b> {lateTerms(late, others)}</>
              : <><b>{questionText(pending, report.mustGoRight)}</b> Claude looks into this next. The answer shows up here and on Today.</>}
          </p>
        </div>
      )}
      <ul className="ask-list">{common.map((o) => row(o.key as DigQuestion, o.q, o.hint, o.soFar))}</ul>
      {canAsk && plan.length > 0 && (
        <>
          <h3 className="eyebrow ask-group">What must go right for {report.ticker}</h3>
          <ul className="ask-list">{plan.map((o) => row(o.key as DigQuestion, o.q, 'the latest results, to see if it’s on track', null))}</ul>
        </>
      )}
    </section>
  );
}
