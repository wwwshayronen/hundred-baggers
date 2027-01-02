import { useState } from 'react';
import type { DigQuestion, Report } from '@hb/shared';
import { api, invalidate } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { answeredQuestion, answeredWhen, pendingQuestion, questionText } from '../../lib/digQuestion.ts';
import { changeOptions, decidedLine, type SoftCall } from '../../lib/decisionNote.ts';
import { callEffect, callToast, lateSince, lateTerms, pauseTerms, tickerList } from '../../lib/digPause.ts';
import { callReason, soldLine } from '../../lib/sellCheck.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { CallSheet } from './CallSheet.tsx';
import { DecideSheet } from './DecideSheet.tsx';
import { DigSheet } from './DigSheet.tsx';
import { SecondLook } from './SecondLook.tsx';
import { BuyHeadsUp, BuyRow } from './HowToBuy.tsx';
import { justAdded } from '../../lib/howToBuy.ts';
import { useAskClaude } from './useAskClaude.ts';
import { useOtherDigs } from './useOtherDigs.ts';
import { LookedBackNote } from '../lookback/LookedBackNote.tsx';

/** Nothing can have happened yet on the day you made the call. */
const sameDay = (at?: string) => !!at && Date.now() - Date.parse(at) < 864e5;

/** The four choices after reading a report — and, once you've decided, your call with a way to change it. */
export function DecisionBar({ report, answerAbove = false }: {
  report: Report;
  /** The deep dive that answered your question is right above: don't repeat its answer here. */
  answerAbove?: boolean;
}) {
  // Held up here, so adding from a second look keeps its last step open while your call below it changes.
  const [looking, setLooking] = useState<Report | null>(null);
  return (
    <>
      <Choices report={report} answerAbove={answerAbove} onLook={() => setLooking(report)} />
      <SecondLook stock={looking} onClose={() => setLooking(null)} />
    </>
  );
}

function Choices({ report, answerAbove, onLook }: { report: Report; answerAbove: boolean; onLook: () => void }) {
  const [adding, setAdding] = useState(false);
  const [call, setCall] = useState<SoftCall | null>(null);
  const [digging, setDigging] = useState(false);
  const toast = useToast();
  const others = useOtherDigs(report.id);

  const refresh = () => invalidate('today', 'reports', `report:${report.id}`);

  const ask = useAskClaude(report);
  const keepResearching = async (question: DigQuestion | undefined) => { if (await ask(question)) setDigging(false); };

  const confirmCall = async (c: SoftCall, note: string) => {
    try {
      await api.decide(report.id, { action: c, note: note || undefined });
      refresh();
      setCall(null);
      toast(callToast(c, others));
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const sheets = (
    <>
      <DecideSheet key={report.id} report={report} open={adding} onClose={() => setAdding(false)} />
      <CallSheet report={report} call={call} effect={call ? callEffect(call, others) : ''} onClose={() => setCall(null)} onConfirm={confirmCall} />
      <DigSheet report={report} others={others} open={digging} onClose={() => setDigging(false)} onConfirm={keepResearching} />
    </>
  );

  if (report.status === 'added') {
    return (
      <div className="decided">
        <div className="decided-head"><span className="decided-icon good" aria-hidden><Icon name="check" size={16} /></span> <b>{decidedLine('added', report.decidedAt)}</b></div>
        <LookedBackNote report={report} />
        {justAdded(report.decidedAt) && <BuyRow report={report} title={`How to buy ${report.ticker}`} body="If you haven’t yet · 4 steps" />}
        <a className="btn ghost block" href={href({ name: 'portfolio' })}>See it in My 10 <Icon name="chevron" size={16} /></a>
      </div>
    );
  }

  const said = callReason(report);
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
        {said
          ? <blockquote className="decided-note"><span className="faint">{said.label}</span>{said.text}</blockquote>
          : <p className="faint" style={{ fontSize: 13, margin: 0 }}>No reason written down.</p>}
        <LookedBackNote report={report} />
        {watch && !sameDay(report.decidedAt) && (
          <button className="btn block" onClick={onLook}><Icon name="search" size={18} /> Take a second look</button>
        )}
        <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
          Changed your mind? That’s fine — new facts are a good reason to.
        </p>
        {options.includes('add') && <BuyHeadsUp report={report} />}
        {options.includes('add') && (
          <button className="btn primary block" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Add to my 10</button>
        )}
        {options.includes('watchlist') && <button className="btn ghost block" onClick={() => setCall('watchlist')}>Move to watchlist instead</button>}
        {options.includes('pass') && <button className="btn ghost block" onClick={() => setCall('pass')}>Pass instead</button>}
        {sheets}
      </div>
    );
  }

  const answered = answeredQuestion(report);
  if (answered) {
    const { chapter } = answered;
    return (
      <div className="stack" style={{ gap: 10 }}>
        <div className="dig-answered">
          <div className="dig-answered-head">
            <span className="decided-icon good" aria-hidden><Icon name="check" size={16} /></span>
            <span style={{ minWidth: 0 }}>
              <span className="faint">Your question · answered {answeredWhen(chapter.date)}</span>
              <b>{questionText(answered.question, report.mustGoRight)}</b>
            </span>
          </div>
          {chapter.answer && !answerAbove && <p className="dig-answered-a"><span className="sr-only">Short answer: </span>{chapter.answer}</p>}
          <div className="row" style={{ gap: 8 }}>
            {!answerAbove && (
              <a className="btn ghost small" style={{ flex: 1 }} href={href({ name: 'report', id: report.id, tab: 'dives', focus: [`day-${chapter.day}`] })}>
                Read the dive
              </a>
            )}
            <button className="btn ghost small" style={{ flex: 1 }} onClick={() => setDigging(true)} aria-label={`Ask another question about ${report.ticker}`}>Ask another</button>
          </div>
        </div>
        <p className="dig-ready"><b>Ready to decide?</b> If that settles it, make your call. Not sure yet is fine too: ask another question. New picks stay paused until you decide{others?.length ? ` on ${tickerList([report.ticker, ...others])}` : ''}.</p>
        <BuyHeadsUp report={report} />
        <button className="btn primary block" onClick={() => setAdding(true)}><Icon name="plus" /> Add to my 10</button>
        <div className="row">
          <button className="btn ghost" style={{ flex: 1 }} onClick={() => setCall('watchlist')}>Watchlist</button>
          <button className="btn ghost" style={{ flex: 1 }} onClick={() => setCall('pass')}>Pass</button>
        </div>
        {sheets}
      </div>
    );
  }

  const late = lateSince(report);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <BuyHeadsUp report={report} />
      <button className="btn primary block" onClick={() => setAdding(true)}><Icon name="plus" /> Add to my 10</button>
      {report.status === 'researching' ? (
        <div className="dig-pending" aria-live="polite">
          <span className="dig-pending-icon" aria-hidden><Icon name="search" size={16} strokeWidth={2.2} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="faint">Next deep dive</span>
            <b>{questionText(pendingQuestion(report), report.mustGoRight)}</b>
          </span>
          <button className="btn ghost small" onClick={() => setDigging(true)} aria-label={`Change the question for ${report.ticker}`}>Change</button>
        </div>
      ) : (
        <button className="btn block" onClick={() => setDigging(true)}>
          <Icon name="layers" /> Not sure yet — keep researching
        </button>
      )}
      {report.status === 'researching' && (
        <div className="dig-pause">
          <Icon name="pause" size={18} />
          {late
            ? <p><b>This deep dive is late</b> {lateTerms(late, others)}</p>
            : <p><b>New picks are paused</b> {pauseTerms(report.ticker, others)}</p>}
        </div>
      )}
      <div className="row">
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => setCall('watchlist')}>Watchlist</button>
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => setCall('pass')}>Pass</button>
      </div>
      {sheets}
    </div>
  );
}
