import { useEffect, useMemo, useRef, useState } from 'react';
import type { StoryCheck } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href, navigate, type Route } from '../../app/router.ts';
import {
  checkVisit, leftOver, minutes, needsLine, readVisitDraft, resultLine, startAt, visitSummary,
  type Need, type StockResult, type VisitDraft, type VisitStock,
} from '../../lib/checkVisit.ts';
import { cleanLookBack, dateText, pastCalls, review, sinceCall, withReview, type LookVerdict } from '../../lib/lookBack.ts';
import { storage } from '../../lib/storage.ts';
import { heldFor } from '../../lib/thesis.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { ThesisField } from '../decide/ThesisField.tsx';
import { SameCall, SinceThen } from '../lookback/LookParts.tsx';
import { StoryCheckCard, forgetCheckDraft } from './StoryCheckCard.tsx';

const goBack = () => (history.length > 1 ? history.back() : navigate({ name: 'portfolio' }));
const draftKey = (slot: number) => `hb:visit:${slot}`;

/**
 * The check-up of your 10 (#/checkup): stock by stock, everything that stock needs on one page, saved together.
 * Any part can be left for next time, and every stock is saved before the next one opens.
 */
export function CheckupScreen() {
  const { data: holdings, error, reload } = useResource('portfolio', api.portfolio);
  const { data: rawLog, error: logError } = useResource('lookback', api.lookBack);
  const log = useMemo(() => (rawLog !== undefined || logError ? cleanLookBack(rawLog ?? null) : undefined), [rawLog, logError]);

  // Fixed when the screen opens, so saving one stock doesn't reshuffle the rest.
  const [stocks, setStocks] = useState<VisitStock[] | null>(null);
  useEffect(() => {
    if (!stocks && holdings && log) setStocks(checkVisit(holdings, log));
  }, [stocks, holdings, log]);

  const [step, setStep] = useState(-1); // -1 = the list, 0.. = a stock, stocks.length = done
  const [results, setResults] = useState<StockResult[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Esc in a text field only leaves the field.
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

  const total = stocks?.length ?? 0;
  const current = step >= 0 && step < total ? stocks![step]! : null;
  const holding = current ? holdings?.find((h) => h.slot === current.slot && h.reportId === current.reportId) ?? null : null;
  const next = (r: StockResult) => { setResults((rs) => [...rs, r]); setStep((s) => s + 1); };

  return (
    <main className="screen lesson lookback checkup">
      <header className="lesson-top">
        <button className="icon-btn" onClick={goBack} aria-label="Close the check-up"><Icon name="close" /></button>
        {current && (
          <div className="lesson-progress" role="progressbar" aria-label="Check-up progress" aria-valuemin={1} aria-valuemax={total}
            aria-valuenow={step + 1} aria-valuetext={`Stock ${step + 1} of ${total}: ${current.ticker}`}>
            {stocks!.map((s, i) => <span key={s.slot} className={i <= step ? 'on' : undefined} />)}
          </div>
        )}
      </header>

      {!stocks && (error && !holdings
        ? <div className="lesson-page"><LoadError what="your 10" error={error} onRetry={reload} safe="Your stocks and notes are safe" /></div>
        : (
          <div className="lesson-page" aria-busy="true" aria-label="Loading your 10">
            <div className="skeleton" style={{ height: 36, width: '60%' }} />
            <div className="skeleton" style={{ height: 240 }} />
          </div>
        ))}

      {stocks && step === -1 && (total
        ? <Overview stocks={stocks} onStart={(slot) => { setStocks(startAt(stocks, slot)); setStep(0); }} />
        : <AllDone any={!!holdings?.length} />)}

      {current && holding && (
        <StockStep key={current.slot} stock={current} holding={holding} index={step} total={total} headingRef={headingRef} onDone={next} />
      )}
      {current && !holding && holdings && <Gone stock={current} headingRef={headingRef} onNext={() => setStep((s) => s + 1)} />}

      {stocks && total > 0 && step >= total && <Done results={results} headingRef={headingRef} />}
    </main>
  );
}

function Overview({ stocks, onStart }: { stocks: VisitStock[]; onStart: (slot: number) => void }) {
  const first = stocks[0]!;
  return (
    <>
      <div className="lesson-page">
        <div className="eyebrow lesson-eyebrow">Check-up of your 10</div>
        <h1 tabIndex={-1} className="lesson-title">{stocks.length === 1 ? `${first.ticker} could use a look` : `${stocks.length} stocks, one at a time`}</h1>
        <p className="muted plan-lead">Everything a stock needs is on one page. Do one now and the rest another day: each is saved as you go.</p>
        <ul className="lookback-list checkup-list" aria-label="Stocks in this check-up">
          {stocks.map((s) => (
            <li key={s.slot}>
              <button type="button" onClick={() => onStart(s.slot)} aria-label={`${s.ticker}: ${needsLine(s)}, about ${minutes(s)} min`}>
                <span className="avatar">{s.ticker.slice(0, 4)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{s.name}</b>
                  <span className="faint">{needsLine(s)}</span>
                </span>
                <span className="faint num checkup-min">{minutes(s)} min</span>
                <Icon name="chevron" size={16} />
              </button>
            </li>
          ))}
        </ul>
        <div className="lookback-rule">
          <Icon name="anchor" size={18} />
          <p><b>Look at the company, not the price.</b> You’re checking whether your reasons still hold, not whether you’re up or down.</p>
        </div>
      </div>
      <footer className="lesson-foot">
        <div className="lesson-actions">
          <button className="btn block primary" onClick={() => onStart(first.slot)}>Start with {first.ticker}</button>
        </div>
      </footer>
    </>
  );
}

function StockStep({ stock, holding: h, index, total, headingRef, onDone }: {
  stock: VisitStock; holding: PortfolioItem; index: number; total: number;
  headingRef: React.RefObject<HTMLHeadingElement | null>; onDone: (r: StockResult) => void;
}) {
  const { data: report, error: reportError, reload } = useResource(`report:${h.reportId}`, () => api.report(h.reportId));
  const reportReady = report !== undefined || !!reportError;
  const hasStory = !!report && (report.mustGoRight.length > 0 || report.killSwitches.length > 0);
  const needs = (n: Need) => stock.needs.includes(n);
  const call = useMemo(() => pastCalls([], [h])[0]!, [h]);
  const since = useMemo(() => sinceCall(call, report ?? null, h), [call, report, h]);

  const [draft] = useState(() => readVisitDraft(storage.get<unknown>(draftKey(h.slot), null), h));
  const [note, setNote] = useState(draft?.note ?? '');
  const [look, setLook] = useState<LookVerdict | null>(draft?.look ?? null);
  const [lesson, setLesson] = useState(draft?.lesson ?? '');
  const [story, setStory] = useState<Pick<StoryCheck, 'keep' | 'rethink'> | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  /** The reason this page itself wrote (a retry may write it again; one written elsewhere is left alone). */
  const wrote = useRef(false);

  const keep = (over: Partial<Pick<VisitDraft, 'note' | 'look' | 'lesson'>>) => {
    const d = { note, look, lesson, ...over };
    setNote(d.note); setLook(d.look); setLesson(d.lesson);
    storage.set(draftKey(h.slot), { ...d, reportId: h.reportId, addedAt: h.addedAt, at: new Date().toISOString() } satisfies VisitDraft);
  };

  const result: StockResult = {
    slot: h.slot, ticker: h.ticker, needs: stock.needs,
    ...(needs('reason') && note.trim() ? { reason: true as const } : {}), ...(needs('story') && story ? { story } : {}), ...(needs('look') && look ? { look } : {}),
  };
  const left = leftOver(result).length;
  const nothing = left === stock.needs.length;
  const last = index === total - 1;

  /** Saves what's answered; then the next stock, or the one next step you followed. */
  const save = async (then?: Route) => {
    if (saving) return;
    setSaving(true);
    setFailed(null);
    try {
      if (result.reason && (wrote.current || !h.note.trim())) { await api.updateHoldingNote(h.slot, note.trim()); wrote.current = true; }
      if (result.story) { await api.saveStoryCheck(h.slot, { at: new Date().toISOString(), ...result.story }); forgetCheckDraft(h.slot); }
      if (result.look) await api.saveLookBack(withReview({ reviews: {} }, review(call, result.look, lesson)));
      if (!nothing) { storage.set(draftKey(h.slot), null); invalidate('portfolio', 'lookback'); }
      if (then) navigate(then);
      else onDone(result);
    } catch (e) {
      invalidate('portfolio', 'lookback'); // some parts may be saved already
      setFailed((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <>
      <div className="lesson-page">
        <div className="eyebrow lesson-eyebrow">Check-up · {index + 1} of {total}</div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{h.ticker} · {h.name}</h1>
        <p className="faint lookback-when">Bought {dateText(h.addedAt)} · held for {heldFor(h.addedAt)}</p>
        {stock.weak !== undefined && (
          <p className="checkup-weak"><b>The weakest fit in your 10 ({stock.weak.toFixed(1)} of 10).</b> Not a reason to sell on its own, but a good one to be honest about.</p>
        )}

        {needs('reason') ? (
          <section className="checkup-part" aria-labelledby="cu-why" aria-busy={!reportReady}>
            <h2 id="cu-why" className="title-s">Why do you own it?</h2>
            <p className="muted">You haven’t written it down yet. One line is enough, and it’s what keeps you calm when the price swings.</p>
            <ThesisField id="cu-note" label="In your words" report={report} value={note} onChange={(v) => keep({ note: v })} />
          </section>
        ) : (
          <section className="lookback-then" aria-labelledby="cu-then">
            <h2 id="cu-then" className="label-s">Why you bought it</h2>
            <blockquote className="lookback-quote">“{h.note.trim()}”</blockquote>
          </section>
        )}

        {needs('story') && (
          !reportReady ? <div className="skeleton" style={{ height: 240 }} />
          : hasStory ? <StoryCheckCard holding={h} report={report!} onAnswers={setStory} />
          : reportError && reportError.name !== 'NotFoundError' ? <LoadError what="the story check" error={reportError} onRetry={reload} />
          : <p className="muted">There’s no research to check {h.ticker}’s story against, so this part is skipped.</p>
        )}

        {needs('look') && (
          <>
            <SinceThen since={since} ready={reportReady} reportId={h.reportId} />
            <SameCall call={call} verdict={look} lesson={lesson} storyAbove={needs('story') && hasStory}
              onVerdict={(v) => keep({ look: v })} onLesson={(v) => keep({ lesson: v })} onNext={(to) => void save(to)} />
          </>
        )}
        {failed && <p className="plan-each plan-error" role="alert">Couldn’t save that. {failed}</p>}
      </div>

      <footer className="lesson-foot">
        {!nothing && left > 0 && <p className="faint checkup-left">What you leave open waits for next time.</p>}
        <div className="lesson-actions">
          <button className={`btn block${nothing ? '' : ' primary'}`} disabled={saving} onClick={() => void save()}>
            {saving ? 'Saving…' : nothing ? (last ? 'Skip and finish' : 'Skip for now') : last ? 'Save and finish' : 'Save · next stock'}
          </button>
        </div>
      </footer>
    </>
  );
}

/** Sold or swapped somewhere else while the check-up was open. */
function Gone({ stock, headingRef, onNext }: { stock: VisitStock; headingRef: React.RefObject<HTMLHeadingElement | null>; onNext: () => void }) {
  return (
    <>
      <div className="lesson-page">
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{stock.ticker} isn’t in your 10 any more</h1>
        <p className="muted plan-lead">Nothing to check here.</p>
      </div>
      <footer className="lesson-foot"><div className="lesson-actions"><button className="btn block primary" onClick={onNext}>Go on</button></div></footer>
    </>
  );
}

function AllDone({ any }: { any: boolean }) {
  return (
    <>
      <div className="lesson-page">
        <div className="lookback-empty-icon" aria-hidden="true"><Icon name="check" size={26} /></div>
        <h1 tabIndex={-1} className="lesson-title">{any ? 'Nothing to check today' : 'No stocks to check yet'}</h1>
        <p className="muted plan-lead">
          {any
            ? 'Every stock has your reason and a recent look. Each one comes back about every 3 months, around the time companies report results.'
            : 'Once a stock is in your 10, it comes back here a month later, so you can see whether your reason held up.'}
        </p>
      </div>
      <footer className="lesson-foot"><div className="lesson-actions"><a className="btn block primary" href={href({ name: 'portfolio' })}>Back to My 10</a></div></footer>
    </>
  );
}

const DOT = { good: 'good', ok: 'ok', bad: 'bad', none: '' } as const;

function Done({ results, headingRef }: { results: StockResult[]; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const s = visitSummary(results);
  return (
    <>
      <div className="lesson-page">
        <div className="lesson-done-icon" aria-hidden="true"><Icon name="check" size={28} /></div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{s.title}</h1>
        <p className="muted plan-lead">{s.body}</p>
        <ul className="lookback-list checkup-list" aria-label="What you found">
          {results.map((r) => {
            const line = resultLine(r);
            return (
              <li key={r.slot}>
                <a href={href({ name: 'portfolio', slot: r.slot })}>
                  <span className="avatar">{r.ticker.slice(0, 4)}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>{r.ticker}</b>
                    <span className="faint checkup-found">{line.tone !== 'none' && <span className={`bench-dot ${DOT[line.tone]}`} aria-hidden="true" />}{line.text}</span>
                  </span>
                  <Icon name="chevron" size={16} />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
      <footer className="lesson-foot"><div className="lesson-actions"><a className="btn block primary" href={href({ name: 'portfolio' })}>Back to My 10</a></div></footer>
    </>
  );
}
