import { useEffect, useMemo, useRef, useState } from 'react';
import { api, useResource } from '../../api/index.ts';
import { href, navigate, type Route } from '../../app/router.ts';
import { relativeDay } from '../../lib/format.ts';
import {
  TIP_HOOKS, TIP_SOURCES, TIP_STEPS, TIP_STEP_NAME, VERDICT_LABEL, askState, cleanQuery, findResearched, queryIssue, tipNotes, tipSummary,
  type TipHook, type TipLearn, type TipNote, type TipSource,
} from '../../lib/tipCheck.ts';
import { tipKey, type TipRequest } from '@hb/shared';
import type { ReportSummary } from '../../api/types.ts';
import { isNewAnswer, needsUpdate, notFoundBefore, researchDateLine, tipsLine } from '../../lib/yourTips.ts';
import { AskUpdate } from './TipsScreen.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PlainWordsProvider, Worded, useMarked } from '../../ui/PlainWords.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';

const goBack = () => (history.length > 1 ? history.back() : navigate({ name: 'today' }));

/** The four questions Claude asks of every company — ones anyone can ask of a tip. */
const CLAUDE_CHECKS: { title: string; body: string; term: string; word: string }[] = [
  { title: 'Is it still small?', body: 'Usually under $1 billion in market value. A $500 billion giant would need to become worth $50 trillion to grow 100×.', term: 'marketCap', word: 'market value' },
  { title: 'Does it earn a lot on the money it puts back in?', body: 'Return on capital (ROIC) of 15% or more lets growth pay for itself.', term: 'roic', word: 'return on capital' },
  { title: 'Do the founders or bosses own a big piece?', body: 'Bosses with a lot of their own money in it tend to think in decades, not quarters.', term: 'insiderOwnership', word: 'insider ownership' },
  { title: 'Is the price sensible for the profits?', body: 'Even a great company can be a poor buy at too high a price.', term: 'peRatio', word: 'price compared with profits' },
];

const learnRoute = (l: TipLearn): Route => ('lesson' in l ? { name: 'lesson', id: l.lesson } : { name: 'learn', term: l.term });

const researchedOn = (iso: string) => {
  const d = relativeDay(iso);
  return d === 'Today' || d === 'Yesterday' ? `Researched ${d.toLowerCase()}` : `Researched ${d}`;
};

/**
 * "Heard about a stock?" — which company → how you heard about it → the tip check, then (if you like) ask Claude
 * to research the company in the next daily run. Full screen, one job at a time, like the money plan.
 */
export function TipScreen({ q }: { q?: string }) {
  const { data: loadedReports, error: reportsError } = useResource('reports', api.reports);
  // Research that can't load just means no matches — the check must never wait on it forever.
  const reports = loadedReports ?? (reportsError ? [] : undefined);
  const { data: tips } = useResource('tips', api.tips);
  const [step, setStep] = useState(0);
  const [text, setText] = useState(q ?? '');
  const [source, setSource] = useState<TipSource | null>(null);
  const [hooks, setHooks] = useState<TipHook[]>([]);
  const [touched, setTouched] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const page = TIP_STEPS[step]!;
  const name = cleanQuery(text);
  const issue = queryIssue(text);
  const matches = useMemo(() => findResearched(text, reports ?? []), [text, reports]);
  const notes = useMemo(() => tipNotes(source, hooks), [source, hooks]);
  const summary = tipSummary(notes);
  const notFound = !issue && notFoundBefore(tipKey(name), tips ?? []);

  useEffect(() => {
    if (step > 0 || touched) headingRef.current?.focus();
    else inputRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') goBack(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (n: number) => { setTouched(true); setStep(n); };
  const toggleHook = (id: TipHook) => setHooks((hs) => (hs.includes(id) ? hs.filter((h) => h !== id) : [...hs, id]));
  const restart = () => { setText(''); setSource(null); setHooks([]); setTouched(false); setStep(0); };

  const primary =
    page === 'which' ? { label: issue === 'empty' ? 'Type a name or ticker' : issue ? 'Use letters, like a name or ticker' : 'Continue', disabled: !!issue, onClick: () => go(1) }
    : page === 'heard' ? { label: source ? 'Check this tip' : 'Pick where you heard it', disabled: !source, onClick: () => go(2) }
    : { label: 'Done', disabled: false, onClick: goBack, plain: true };

  return (
    <main className="screen lesson tip">
      <header className="lesson-top">
        <button className="icon-btn" onClick={goBack} aria-label="Close the tip check"><Icon name="close" /></button>
        <div className="lesson-progress" role="progressbar" aria-label="Tip check progress"
          aria-valuemin={1} aria-valuemax={TIP_STEPS.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${TIP_STEPS.length}: ${TIP_STEP_NAME[page]}`}>
          {TIP_STEPS.map((s, i) => <span key={s} className={i <= step ? 'on' : undefined} />)}
        </div>
      </header>

      <div className="lesson-page" key={page}>
        {page === 'which' && (
          <form noValidate onSubmit={(e) => { e.preventDefault(); if (!primary.disabled) primary.onClick(); }}>
            <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
            <div className="eyebrow lesson-eyebrow">Heard about a stock? · 1 min</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">Which company?</h1>
            <p className="muted plan-lead">
              Someone mentioned a stock and you’re wondering if it’s any good. Before you look at the company, check the tip itself — how it reached you says a lot.
            </p>
            <div className="field">
              <label htmlFor="tip-name" className="title-s plan-label">Company name or ticker</label>
              <input ref={inputRef} id="tip-name" className="input" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60}
                placeholder="e.g. Northwind or NWND" aria-describedby="tip-name-help" aria-invalid={issue === 'unreadable'}
                value={text} onChange={(e) => setText(e.target.value)} />
              <p id="tip-name-help" className={`plan-each${issue === 'unreadable' ? ' plan-error' : notFound ? ' tip-name-hint' : ''}`}>
                {issue === 'unreadable' ? 'Type the company’s name or its ticker — letters, not only numbers.'
                  : notFound ? `Claude couldn’t find “${name}” last time. Try its ticker — the short code it trades under.`
                  : 'The ticker is the short code a stock trades under, like AAPL for Apple.'}
              </p>
            </div>
            {/* Announce only the count — reading the whole list on every keystroke is noise. */}
            <p className="sr-only" role="status">
              {matches.length ? `Claude already researched ${matches.length > 1 ? `${matches.length} matching companies` : 'a matching company'}` : ''}
            </p>
            <div>
              {matches.length > 0 && (
                <section className="tip-known" aria-labelledby="tip-known-head">
                  <h2 id="tip-known-head" className="label-s">Claude already researched {matches.length > 1 ? 'these' : 'this one'}</h2>
                  <div className="stack" style={{ gap: 8 }}>
                    {matches.map((r) => (
                      <a key={r.id} className="sell-link" href={href({ name: 'report', id: r.id })}>
                        <span className="avatar">{r.ticker.slice(0, 4)}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <b>{r.ticker} · {r.name}</b>
                          <span className="faint">{researchedOn(r.createdAt)} · 100× fit {r.fitScore.toFixed(1)} — open the research</span>
                        </span>
                        <Icon name="chevron" size={16} />
                      </a>
                    ))}
                  </div>
                  <p className="faint tip-known-foot">Heard about it somewhere else too? Continue to check the tip.</p>
                </section>
              )}
            </div>
            {!!tips?.length && !matches.length && (
              <a className="sell-link tip-yours" href={href({ name: 'tips' })}>
                <span className="tip-entry-icon" aria-hidden="true"><Icon name="layers" size={18} /></span>
                <span style={{ flex: 1, minWidth: 0 }}><b>Your tips</b><span className="faint">{tipsLine(tips)}</span></span>
                {tips.some(isNewAnswer) && <span className="tips-new" aria-hidden="true">New</span>}
                <Icon name="chevron" size={16} />
              </a>
            )}
          </form>
        )}

        {page === 'heard' && (
          <>
            <div className="eyebrow lesson-eyebrow">Tip check · {name}</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">How did you hear about it?</h1>
            <section aria-labelledby="tip-source-head">
              <h2 id="tip-source-head" className="sr-only">Where you heard about {name}</h2>
              <div className="lesson-options" role="radiogroup" aria-labelledby="tip-source-head" onKeyDown={onRadioKeys}>
                {TIP_SOURCES.map((s, i) => (
                  <button key={s.id} type="button" role="radio" aria-checked={source === s.id} tabIndex={tabStop(source, s.id, i === 0)}
                    className={`lesson-option sell-option tip-option${source === s.id ? ' on' : ''}`} onClick={() => setSource(s.id)}>
                    <span className="sell-radio" aria-hidden="true" />
                    <span style={{ flex: 1, minWidth: 0 }}><b>{s.label}</b></span>
                  </button>
                ))}
              </div>
            </section>
            <section className="sell-changed" aria-labelledby="tip-hooks-head">
              <h2 id="tip-hooks-head" className="title-s">What caught your eye?</h2>
              <p id="tip-hooks-hint" className="faint" style={{ fontSize: 13, marginTop: 2 }}>Tick any that fit — or none.</p>
              <div className="sell-ticks" role="group" aria-labelledby="tip-hooks-head" aria-describedby="tip-hooks-hint">
                {TIP_HOOKS.map((h) => {
                  const on = hooks.includes(h.id);
                  return (
                    <button key={h.id} type="button" role="checkbox" aria-checked={on} className={`sell-tick${on ? ' on' : ''}`} onClick={() => toggleHook(h.id)}>
                      <span className="sell-box" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
                      <span>{h.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {page === 'check' && (
          <>
            <div className="eyebrow lesson-eyebrow">Tip check · {name}</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{summary.title}</h1>
            <div className={`story-verdict tone-${summary.tone} tip-verdict`}><p>{summary.body}</p></div>

            {notes.length > 0 && (
              <section aria-labelledby="tip-notes-head">
                <h2 id="tip-notes-head" className="label-s">About this tip</h2>
                <ul className="tip-notes">
                  {notes.map((n, i) => <NoteRow key={n.id} note={n} index={i} />)}
                </ul>
              </section>
            )}

            <AskClaude text={text} name={name} source={source} hooks={hooks} reports={reports} />

            <section className="sell-changed" aria-labelledby="tip-claude-head">
              <h2 id="tip-claude-head" className="title-s">Check it yourself, like Claude does</h2>
              <p className="faint" style={{ fontSize: 13, marginTop: 2 }}>Four questions Claude asks of every pick. Look them up for {name}, or ask whoever tipped you.</p>
              <ol className="tip-checks">
                {CLAUDE_CHECKS.map((c, i) => (
                  <li key={c.term}>
                    <span className="tip-check-n num" aria-hidden="true">{i + 1}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <b>{c.title}</b>
                      <span className="muted">{c.body}</span>
                      <a className="tip-learn" href={href({ name: 'learn', term: c.term })}>What does that mean?<span className="sr-only"> ({c.word})</span></a>
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            <a className="sell-link" href={href({ name: 'lesson', id: 'what-is-a-100-bagger' })}>
              <span style={{ flex: 1, minWidth: 0 }}><b>What makes a 100-bagger?</b><span className="faint">The first lesson of the course · 2 min</span></span>
              <Icon name="chevron" size={16} />
            </a>

            <p className="sell-note">
              <Icon name="info" size={16} />
              <span>The check looks at how the tip reached you, not the company — it isn’t advice, and the app never trades.</span>
            </p>
            <button type="button" className="btn ghost tip-again" onClick={restart}>Check another tip</button>
          </>
        )}
      </div>

      <footer className="lesson-foot">
        <div className="lesson-actions">
          {step > 0 && <button className="btn" onClick={() => go(step - 1)} aria-label="Previous step"><Icon name="back" size={18} /></button>}
          <button className={`btn block${'plain' in primary ? '' : ' primary'}`} onClick={primary.onClick} disabled={primary.disabled}>{primary.label}</button>
        </div>
      </footer>
    </main>
  );
}

/**
 * The next step after the check: ask Claude to research the company in the next daily run.
 * Already researched → open it; asked → waiting (or the answer, once it's in).
 */
function AskClaude({ text, name, source, hooks, reports }: {
  text: string; name: string; source: TipSource | null; hooks: TipHook[]; reports: ReportSummary[] | undefined;
}) {
  const { data: tips, error: loadError, reload } = useResource('tips', api.tips);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [justAsked, setJustAsked] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);
  const known = tips ?? (loadError ? [] : undefined);
  const state = known && reports ? askState(text, reports, known) : null;

  const ask = async () => {
    setSending(true);
    setFailed(false);
    try {
      await api.askTip({ query: name, source: source ?? undefined, hooks });
      setJustAsked(true);
      reload();
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  // The button disappears once you've asked — keep focus on the card so keyboard and screen readers follow.
  useEffect(() => { if (justAsked && state?.kind === 'waiting') headRef.current?.focus(); }, [justAsked, state?.kind]);

  if (!state) return <div className="card tip-ask tip-ask-loading" aria-hidden="true" />;

  if (state.kind === 'researched') {
    const r = state.report;
    return (
      <section className="tip-ask-known" aria-labelledby="tip-ask-head">
        <h2 id="tip-ask-head" className="label-s">Claude already researched {r.ticker}</h2>
        <a className="sell-link" href={href({ name: 'report', id: r.id })}>
          <span className="avatar">{r.ticker.slice(0, 4)}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>Read the research on {r.name}</b>
            <span className="faint">{researchedOn(r.createdAt)} · 100× fit {r.fitScore.toFixed(1)}</span>
          </span>
          <Icon name="chevron" size={16} />
        </a>
      </section>
    );
  }

  if (state.kind === 'answered') return <TipAnswerCard tip={state.tip} onAsked={() => setJustAsked(true)} />;

  const waiting = state.kind === 'waiting';
  return (
    <section className={`card tip-ask${waiting ? ' is-waiting' : ''}`} aria-labelledby="tip-ask-head">
      <div aria-live="polite">
        {waiting ? (
          <>
            <div className="tip-ask-status"><span className="tip-ask-dot" aria-hidden="true"><Icon name="check" size={14} strokeWidth={2.6} /></span>
              {justAsked ? 'Asked' : `You asked ${relativeDay(state.tip.askedAt) === 'Today' ? 'today' : relativeDay(state.tip.askedAt) === 'Yesterday' ? 'yesterday' : `on ${relativeDay(state.tip.askedAt)}`}`}
            </div>
            <h2 id="tip-ask-head" ref={headRef} tabIndex={-1} className="title-s">Claude will look into {state.tip.query}</h2>
            <p className="muted">In the next daily research, usually ready by morning: full research if it could be a 100-bagger, or a short answer why not.</p>
          </>
        ) : (
          <>
            <h2 id="tip-ask-head" className="title-s">Want Claude to look into {name}?</h2>
            <p className="muted">It goes into the next daily research, usually ready by morning: full research if it could be a 100-bagger, or a short answer why not.</p>
            <button type="button" className="btn primary block" onClick={ask} disabled={sending} aria-describedby="tip-ask-private">
              {sending ? 'Asking…' : 'Ask Claude to research it'}
            </button>
            {failed && <p className="plan-error tip-ask-error" role="alert">Couldn’t send that — check your connection and try again.</p>}
            <p id="tip-ask-private" className="faint tip-ask-private">The research only sees the company name — never who asked.</p>
          </>
        )}
      </div>
    </section>
  );
}

/** Claude's answer to a tip you asked about — the essentials, with the full answer (sources, your tip) one tap away. */
function TipAnswerCard({ tip, onAsked }: { tip: TipRequest; onAsked: () => void }) {
  const a = tip.answer!;
  return (
    <PlainWordsProvider reportId={a.reportId} ticker={a.ticker} where={`Claude’s answer on ${a.ticker ?? tip.query}`}>
      <TipAnswerBody tip={tip} onAsked={onAsked} />
    </PlainWordsProvider>
  );
}

function TipAnswerBody({ tip, onAsked }: { tip: TipRequest; onAsked: () => void }) {
  const a = tip.answer!;
  const reasons = a.reasons ?? [];
  // The answer and its reasons read as one piece: each money word is underlined the first time only.
  const marked = useMarked([a.answer, ...reasons]);
  const tone = a.verdict === 'researched' ? 'good' : a.verdict === 'not-a-fit' ? 'bad' : 'ok';
  return (
    <section className="card tip-ask is-answered" aria-labelledby="tip-ask-head">
      <div className={`tip-ask-status tone-${tone}`}>{VERDICT_LABEL[a.verdict]}</div>
      <h2 id="tip-ask-head" className="title-s">Claude’s answer on {a.ticker ?? tip.query}</h2>
      <p><Worded text={a.answer} segs={marked?.[0]} /></p>
      {reasons.length > 0 && <ul className="tip-ask-reasons">{reasons.map((r, i) => <li key={r}><Worded text={r} segs={marked?.[i + 1]} /></li>)}</ul>}
      {a.reportId && <a className="btn primary block" href={href({ name: 'report', id: a.reportId })}>Read the research</a>}
      <a className="tips-link" href={href({ name: 'tips', key: tip.key })}>{a.sources?.length ? 'Sources and the full answer' : 'The full answer'} <Icon name="chevron" size={14} /></a>
      {needsUpdate(tip) ? <AskUpdate tip={tip} onAsked={onAsked} /> : <p className="faint tip-ask-date">{researchDateLine(tip)}</p>}
    </section>
  );
}

function NoteRow({ note, index }: { note: TipNote; index: number }) {
  const word = note.tone === 'bad' ? 'Warning' : note.tone === 'ok' ? 'Keep in mind' : 'Good sign';
  return (
    <li className="tip-note" style={{ '--i': Math.min(index, 5) } as React.CSSProperties}>
      <span className={`tip-note-icon tone-${note.tone}`} aria-hidden="true">
        <Icon name={note.tone === 'bad' ? 'x' : note.tone === 'ok' ? 'info' : 'check'} size={14} strokeWidth={2.6} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="sr-only">{word}: </span>
        <b>{note.title}</b>
        <span className="muted">{note.body}</span>
        {note.learn && <a className="tip-learn" href={href(learnRoute(note.learn))}>{note.learn.label}</a>}
      </span>
    </li>
  );
}
