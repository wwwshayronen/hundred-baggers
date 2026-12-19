import { useEffect, useMemo, useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href, navigate, type Route } from '../../app/router.ts';
import {
  LESSON_MAX, LOOK_AFTER_DAYS, LOOK_VERDICTS, ROUND_SIZE, agoText, callSentence, cleanLookBack, dateText, dueCalls, followUp, nextDue,
  pastCalls, review, roundSummary, sameCallQuestion, sinceCall, verdictLabel, withReview,
  type LookReview, type LookVerdict, type PastCall,
} from '../../lib/lookBack.ts';
import { Icon } from '../../ui/Icon.tsx';
import { fileHref } from '../report/YourFile.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';

const goBack = () => (history.length > 1 ? history.back() : navigate({ name: 'history' }));

const KIND_LABEL: Record<PastCall['kind'], string> = { added: 'Bought', watchlist: 'Watchlist', passed: 'Passed', sold: 'Sold' };

/**
 * "Look back on your calls" (#/lookback) — a few month-old calls, one at a time: what you decided and why, what has
 * happened since, and would you make the same call today? Full screen, like the tip check and the sell check.
 */
export function LookBackScreen() {
  // "Next 3" starts a fresh round from what's still due.
  const [n, setN] = useState(0);
  return <LookBackRound key={n} onAgain={() => setN((x) => x + 1)} />;
}

function LookBackRound({ onAgain }: { onAgain: () => void }) {
  const { data: reports, error: reportsError, reload: reloadReports } = useResource('reports', api.reports);
  const { data: holdings, error: holdingsError, reload: reloadHoldings } = useResource('portfolio', api.portfolio);
  const { data: rawLog, error: logError } = useResource('lookback', api.lookBack);
  // A look-back log that can't load must not block the screen: treat it as empty.
  const log = useMemo(() => (rawLog !== undefined || logError ? cleanLookBack(rawLog ?? null) : undefined), [rawLog, logError]);
  const ready = !!reports && !!holdings && !!log;
  const error = !ready && (reportsError || holdingsError);

  // The round is fixed when the screen opens, so saving an answer doesn't reshuffle what's left.
  const [round, setRound] = useState<{ calls: PastCall[]; total: number; next: ReturnType<typeof nextDue> } | null>(null);
  useEffect(() => {
    if (!ready || round) return;
    const calls = pastCalls(reports!, holdings!);
    const { all, round: picked } = dueCalls(calls, log!);
    setRound({ calls: picked, total: all.length, next: nextDue(calls, log!) });
  }, [ready, round, reports, holdings, log]);

  const [step, setStep] = useState(-1); // -1 = intro, 0.. = a call, calls.length = done
  const [done, setDone] = useState<LookReview[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Esc in the note field only leaves the field, so a half-written line isn't thrown away with the screen.
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) { t.blur(); return; }
      goBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (step >= 0) headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const calls = round?.calls ?? [];
  const total = calls.length;
  const current = step >= 0 && step < total ? calls[step]! : null;

  return (
    <main className="screen lesson lookback">
      <header className="lesson-top">
        <button className="icon-btn" onClick={goBack} aria-label="Close the look-back"><Icon name="close" /></button>
        {current && (
          <div className="lesson-progress" role="progressbar" aria-label="Look-back progress" aria-valuemin={1} aria-valuemax={total}
            aria-valuenow={step + 1} aria-valuetext={`Call ${step + 1} of ${total}: ${current.ticker}`}>
            {calls.map((c, i) => <span key={c.id} className={i <= step ? 'on' : undefined} />)}
          </div>
        )}
      </header>

      {!round && !error && <div className="lesson-page"><Loading /></div>}
      {!round && error && (
        <div className="lesson-page">
          <div className="tips-empty" role="alert">
            <h1 className="title-l">Couldn’t load your calls</h1>
            <p className="muted">Check your connection and try again.</p>
            <button className="btn" onClick={() => { reloadReports(); reloadHoldings(); }}>Try again</button>
          </div>
        </div>
      )}

      {round && step === -1 && (total
        ? <Intro total={round.total} count={total} calls={calls} onStart={() => setStep(0)} />
        : <Empty next={round.next} anyCalls={!!reports?.some((r) => r.status !== 'new') || !!holdings?.length} />)}

      {round && current && (
        <CallStep key={current.id} call={current} index={step} total={total} headingRef={headingRef}
          holding={holdings?.find((h) => h.reportId === current.id) ?? null}
          onSaved={(r) => { setDone((d) => [...d, r]); setStep((s) => s + 1); }} />
      )}

      {round && total > 0 && step >= total && <Done done={done} headingRef={headingRef} left={Math.max(0, round.total - total)} onAgain={onAgain} />}
    </main>
  );
}

function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading your calls">
      <div className="skeleton" style={{ height: 36, width: '60%' }} />
      <div className="skeleton" style={{ height: 80 }} />
      <div className="skeleton" style={{ height: 120 }} />
    </div>
  );
}

function Intro({ total, count, calls, onStart }: { total: number; count: number; calls: PastCall[]; onStart: () => void }) {
  return (
    <>
      <div className="lesson-page">
        <div className="eyebrow lesson-eyebrow">Look back · about {count} min</div>
        <h1 tabIndex={-1} className="lesson-title">Would you make the same calls today?</h1>
        <p className="muted plan-lead">
          {total > count ? `${total} of your calls are a month old or more. Here are ${count} to start` : `${count === 1 ? 'One of your calls is' : `${count} of your calls are`} a month old or more`} —
          what you decided, what has happened since, and whether your reason still holds.
        </p>
        <ul className="lookback-list" aria-label="In this look-back">
          {calls.map((c) => (
            <li key={c.id}>
              <span className="avatar">{c.ticker.slice(0, 4)}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{c.ticker} · {c.name}</b>
                <span className="faint">{KIND_LABEL[c.kind]} {agoText(c.at)}{c.reason ? ' · with your reason' : ''}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="lookback-rule">
          <Icon name="anchor" size={18} />
          <p><b>Judge the reason, not the price.</b> A good call can lose money for a while, and a bad one can get lucky. What matters is whether you decided for reasons that still hold.</p>
        </div>
      </div>
      <footer className="lesson-foot">
        <div className="lesson-actions">
          <button className="btn block primary" onClick={onStart}>Start the look-back</button>
        </div>
      </footer>
    </>
  );
}

function Empty({ next, anyCalls }: { next: ReturnType<typeof nextDue>; anyCalls: boolean }) {
  return (
    <>
      <div className="lesson-page">
        <div className="lookback-empty-icon" aria-hidden="true"><Icon name="calendar" size={26} /></div>
        <h1 tabIndex={-1} className="lesson-title">{anyCalls ? 'Nothing to look back on yet' : 'No calls to look back on yet'}</h1>
        <p className="muted plan-lead">
          {next
            ? `Calls come back here ${LOOK_AFTER_DAYS} days after you make them, so you can see them with fresh eyes. Next up: ${next.call.ticker}, in ${next.inDays} ${next.inDays === 1 ? 'day' : 'days'}.`
            : anyCalls
              ? 'You’ve looked back at all your calls. Stocks you own come back every 3 months; anything new you decide shows up a month later.'
              : `When you buy, watch, pass on or sell a stock, it comes back here ${LOOK_AFTER_DAYS} days later — so you can check whether your reason held up.`}
        </p>
      </div>
      <footer className="lesson-foot">
        <div className="lesson-actions">
          {anyCalls
            ? <a className="btn block" href={href({ name: 'history' })}>See all your research</a>
            : <a className="btn block primary" href={href({ name: 'today' })}>See today’s pick</a>}
        </div>
      </footer>
    </>
  );
}

const nextRoute = (to: 'sell' | 'report' | 'story', c: PastCall): Route =>
  to === 'sell' && c.slot ? { name: 'sell', slot: c.slot }
  : to === 'story' && c.slot ? { name: 'portfolio', slot: c.slot }
  : { name: 'report', id: c.id };

function CallStep({ call, index, total, holding, headingRef, onSaved }: {
  call: PastCall; index: number; total: number; holding: PortfolioItem | null;
  headingRef: React.RefObject<HTMLHeadingElement | null>; onSaved: (r: LookReview) => void;
}) {
  const { data: report, error: reportError } = useResource<Report | null>(`report:${call.id}`, () => api.report(call.id));
  // Older demo stocks have no full research — "what happened since" then uses only your own check-ups.
  const since = useMemo(() => sinceCall(call, report ?? null, holding), [call, report, holding]);
  const sinceReady = report !== undefined || !!reportError;
  const [verdict, setVerdict] = useState<LookVerdict | null>(null);
  const [lesson, setLesson] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const follow = verdict ? followUp(call, verdict) : null;
  const last = index === total - 1;

  /** Saves the answer; then either moves to the next call or, when following the one next step, goes there. */
  const save = async (then?: Route) => {
    if (!verdict || saving) return;
    setSaving(true);
    setFailed(false);
    const r = review(call, verdict, lesson);
    try {
      await api.saveLookBack(withReview({ reviews: {} }, r));
      invalidate('lookback');
      if (then) navigate(then);
      else onSaved(r);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <>
      <div className="lesson-page">
        <div className="eyebrow lesson-eyebrow">Look back · {index + 1} of {total}</div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{callSentence(call)}</h1>
        <p className="faint lookback-when">{dateText(call.at)} · {agoText(call.at)}</p>

        <section className="lookback-then" aria-labelledby="lb-then">
          <h2 id="lb-then" className="label-s">Your reason then</h2>
          {call.reason
            ? <blockquote className="lookback-quote">“{call.reason}”</blockquote>
            : <p className="muted lookback-noreason">You didn’t write one down. Try to remember what made you decide — next time, one line helps a lot.</p>}
        </section>

        <section className="lookback-since" aria-labelledby="lb-since" aria-busy={!sinceReady}>
          <h2 id="lb-since" className="label-s">Since then</h2>
          {!sinceReady ? <div className="skeleton" style={{ height: 56 }} /> : (
            <ul className="lookback-events">
              {since.map((s, i) => (
                <li key={i} className={`is-${s.kind}`}>
                  <span className="lookback-dot" aria-hidden="true" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {s.day
                      ? <a href={href({ name: 'report', id: call.id, tab: 'dives' })}>{s.text}</a>
                      : <span>{s.text}</span>}
                    {s.detail && <span className="faint lookback-detail">{s.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lookback-ask" aria-labelledby="lb-ask">
          <h2 id="lb-ask" className="title-s">{sameCallQuestion(call)}</h2>
          <div className="lesson-options" role="radiogroup" aria-labelledby="lb-ask" onKeyDown={onRadioKeys}>
            {LOOK_VERDICTS.map((v, i) => (
              <button key={v} type="button" role="radio" aria-checked={verdict === v} tabIndex={tabStop(verdict, v, i === 0)}
                className={`lesson-option sell-option${verdict === v ? ' on' : ''}`} onClick={() => setVerdict(v)}>
                <span className="sell-radio" aria-hidden="true" />
                <span style={{ flex: 1, minWidth: 0 }}><b>{verdictLabel(v, call.kind)}</b></span>
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {follow && (
              <div className={`story-verdict tone-${follow.tone} lookback-follow`}>
                <b>{follow.title}</b>
                <p>{follow.body}</p>
                {follow.next && (
                  <>
                    <a className="lookback-next" href={href(nextRoute(follow.next.to, call))} aria-describedby="lb-next-hint"
                      onClick={(e) => {
                        // Following the next step keeps your answer: save it first, then go.
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                        e.preventDefault();
                        void save(nextRoute(follow.next!.to, call));
                      }}>
                      {follow.next.label} <Icon name="chevron" size={14} />
                    </a>
                    <span id="lb-next-hint" className="faint lookback-next-hint">Your answer is saved first.</span>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {verdict && (
          <div className="field lookback-lesson">
            <label htmlFor="lb-lesson" className="title-s plan-label">A line for future you <span className="faint">(optional)</span></label>
            <input id="lb-lesson" className="input" maxLength={LESSON_MAX} autoComplete="off"
              placeholder={verdict === 'different' ? 'e.g. I bought on excitement, not numbers' : 'e.g. Wait for a second year of results'}
              value={lesson} onChange={(e) => setLesson(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void save(); }} />
          </div>
        )}
        {failed && <p className="plan-each plan-error" role="alert">Couldn’t save that — check your connection and try again.</p>}
      </div>

      <footer className="lesson-foot">
        <div className="lesson-actions">
          <button className="btn block primary" disabled={!verdict || saving} onClick={() => void save()}>
            {!verdict ? 'Pick an answer' : saving ? 'Saving…' : last ? 'Save and finish' : 'Save · next call'}
          </button>
        </div>
      </footer>
    </>
  );
}

function Done({ done, left, headingRef, onAgain }: { done: LookReview[]; left: number; onAgain: () => void; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const s = roundSummary(done);
  const lessons = done.filter((r) => r.lesson);
  return (
    <>
      <div className="lesson-page">
        <div className="lesson-done-icon" aria-hidden="true"><Icon name="check" size={28} /></div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{s.title}</h1>
        <p className="muted plan-lead">{s.body}</p>
        <ul className="lookback-list" aria-label="Your answers">
          {done.map((r) => (
            <li key={r.id}>
              {/* Your answer is now part of the stock's file: one tap to see it next to the research. */}
              <a className="lookback-file" href={fileHref(r.id)}>
                <span className="avatar">{r.ticker.slice(0, 4)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{r.ticker}</b>
                  <span className="faint">{KIND_LABEL[r.kind]} {agoText(r.callAt)}<span className="sr-only">, {r.verdict === 'same' ? 'holds' : r.verdict === 'different' ? 'changed' : 'not sure'} — open your file on {r.ticker}</span></span>
                </span>
                <span className={`chip ${r.verdict === 'same' ? 'good' : r.verdict === 'different' ? 'ok' : ''}`} aria-hidden="true">
                  {r.verdict === 'same' ? 'Holds' : r.verdict === 'different' ? 'Changed' : 'Not sure'}
                </span>
                <Icon name="chevron" size={16} />
              </a>
            </li>
          ))}
        </ul>
        {lessons.length > 0 && (
          <section aria-labelledby="lb-lessons">
            <h2 id="lb-lessons" className="label-s">Notes for future you</h2>
            <ul className="lookback-lessons">
              {lessons.map((r) => <li key={r.id}>“{r.lesson}”<span className="faint">{r.ticker} · {KIND_LABEL[r.kind].toLowerCase()}</span></li>)}
            </ul>
          </section>
        )}
        <p className="faint lookback-nextline">
          {left ? `${left} more ${left === 1 ? 'call is' : 'calls are'} ready whenever you are — ${ROUND_SIZE} at a time.` : 'New calls come back here a month after you make them.'}
        </p>
      </div>
      <footer className="lesson-foot">
        <div className="lesson-actions">
          {left
            ? <><a className="btn block" href={href({ name: 'history' })}>Done for now</a><button className="btn block primary" onClick={onAgain}>Next {Math.min(left, ROUND_SIZE)}</button></>
            : <a className="btn block primary" href={href({ name: 'history' })}>Done</a>}
        </div>
      </footer>
    </>
  );
}
