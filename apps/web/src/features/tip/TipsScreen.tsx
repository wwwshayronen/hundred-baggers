import { useEffect, useRef, useState } from 'react';
import type { TipAnswer, TipRequest } from '@hb/shared';
import { api, invalidate, useDemo, useResource } from '../../api/index.ts';
import { href, navigate } from '../../app/router.ts';
import { CLAUDE_CHECKS, TIP_HOOKS, TIP_SOURCES, VERDICT_LABEL, checkSearchUrl, tipNotes, type TipHook, type TipSource } from '../../lib/tipCheck.ts';
import {
  ASK_TERMS, VERDICT_SHORT, VERDICT_TONE, answeredText, daysBetween, isLateTip, isNewAnswer, lateTipText, needsUpdate, orderTips, researchDateLine, tipName, tipTitle,
  waitingText,
} from '../../lib/yourTips.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlainWordsProvider, Worded, useMarked } from '../../ui/PlainWords.tsx';

const goBack = () => (history.length > 1 ? history.back() : navigate({ name: 'today' }));
const toList = () => navigate({ name: 'tips' });

/** "Your tips" (#/tips) — the companies you asked Claude to look into; `tipKey` opens one answer (#/tips/<key>). */
export function TipsScreen({ tipKey }: { tipKey?: string }) {
  const { data: tips, error, reload } = useResource('tips', api.tips);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') (tipKey ? toList() : goBack()); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tipKey]);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [tipKey]);
  const loaded = !!tips;
  const tip = tipKey ? tips?.find((t) => t.key === tipKey) : undefined;
  // Asking for an update turns the answer back into "Claude is looking into…" — move focus with it.
  const answered = !!tip?.answer;
  useEffect(() => { if (loaded) headingRef.current?.focus({ preventScroll: true }); }, [loaded, tipKey, answered]);

  return (
    <main className="screen lesson tip tips">
      <header className="lesson-top">
        {tipKey
          ? <button className="icon-btn" onClick={toList} aria-label="Back to your tips"><Icon name="back" /></button>
          : <button className="icon-btn" onClick={goBack} aria-label="Close your tips"><Icon name="close" /></button>}
        <span className="tips-top-title">{tipKey ? 'Your tips' : ''}</span>
      </header>

      <div className="lesson-page" key={tipKey ?? 'list'}>
        {!tips && !error && <Loading />}
        {!tips && error && (
          <div className="tips-empty" role="alert">
            <h1 ref={headingRef} tabIndex={-1} className="title-l">Couldn’t load your tips</h1>
            <p className="muted">Check your connection and try again.</p>
            <button className="btn" onClick={reload}>Try again</button>
          </div>
        )}
        {tips && !tipKey && <TipList tips={tips} headingRef={headingRef} />}
        {tips && tipKey && (tip
          ? <TipDetail tip={tip} headingRef={headingRef} />
          : (
            <div className="tips-empty">
              <h1 ref={headingRef} tabIndex={-1} className="title-l">That tip isn’t in your list</h1>
              <p className="muted">It may have been asked from another account.</p>
              <a className="btn" href={href({ name: 'tips' })}>See your tips</a>
            </div>
          ))}
      </div>

      <footer className="lesson-foot">
        <div className="lesson-actions">
          {tipKey
            ? <a className="btn block" href={href({ name: 'tips' })}>All your tips</a>
            : <a className="btn block primary" href={href({ name: 'tip' })}>Check a tip</a>}
        </div>
      </footer>
    </main>
  );
}

function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading your tips">
      <div className="skeleton" style={{ height: 36, width: '50%' }} />
      <div className="skeleton" style={{ height: 64 }} />
      <div className="skeleton" style={{ height: 64 }} />
    </div>
  );
}

function TipList({ tips, headingRef }: { tips: TipRequest[]; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const demo = useDemo();
  const ordered = orderTips(tips);
  const fresh = ordered.filter(isNewAnswer);
  const late = ordered.filter((t) => isLateTip(t));
  const waiting = ordered.filter((t) => !t.answer && !isLateTip(t));
  const read = ordered.filter((t) => t.answer && !isNewAnswer(t));

  if (!tips.length) {
    return (
      <div className="tips-empty">
        <span className="tip-entry-icon tips-empty-icon" aria-hidden="true"><Icon name="question" size={22} /></span>
        <h1 ref={headingRef} tabIndex={-1} className="title-l">No tips yet</h1>
        <p className="muted">When someone mentions a stock, check the tip here and ask Claude to look into the company. Its answer shows up in this list.</p>
      </div>
    );
  }

  const skip = async () => { if ((await import('../../api/demoApi.ts')).demoAnswerTips()) invalidate('tips'); };

  return (
    <>
      <div className="eyebrow lesson-eyebrow">Heard about a stock?</div>
      <h1 ref={headingRef} tabIndex={-1} className="lesson-title">Your tips</h1>
      <p className="muted plan-lead">Companies you asked Claude to look into. Only you see this list.</p>

      {fresh.length > 0 && <Group title={fresh.length > 1 ? 'New answers' : 'New answer'} tips={fresh} />}
      {late.length > 0 && <WaitingGroup id="tips-late" title={late.length > 1 ? 'Late answers' : 'Late answer'} tips={late} late />}
      {waiting.length > 0 && <WaitingGroup id="tips-waiting" title="Claude is looking into" tips={waiting} />}
      {demo && late.length + waiting.length > 0 && (
        <button className="btn ghost small demo-skip" onClick={skip}>
          <Icon name="calendar" size={16} /> Demo: skip to tomorrow’s research
        </button>
      )}
      {read.length > 0 && <Group title="Answered" tips={read} />}
    </>
  );
}

/** Tips without an answer: on time, or late. Each opens its own page, with what you can look up meanwhile. */
function WaitingGroup({ id, title, tips, late }: { id: string; title: string; tips: TipRequest[]; late?: boolean }) {
  return (
    <section className="tips-group" aria-labelledby={id}>
      <h2 id={id} className="label-s">{title}</h2>
      <ul className="tips-list">
        {tips.map((t) => {
          const w = waitingText(t);
          return (
            <li key={t.key}>
              <a className={`sell-link tips-row ${late ? 'is-late' : 'is-waiting'}`} href={href({ name: 'tips', key: t.key })}>
                <span className={`tips-row-icon${late ? ' tone-ok' : ''}`} aria-hidden="true">{late ? <Icon name="pause" size={14} /> : <span className="tips-pulse" />}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{t.query}</b>
                  <span className="faint">{w.status} · {w.detail}</span>
                </span>
                <Icon name="chevron" size={16} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Group({ title, tips }: { title: string; tips: TipRequest[] }) {
  const id = `tips-${title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section className="tips-group" aria-labelledby={id}>
      <h2 id={id} className="label-s">{title}</h2>
      <ul className="tips-list">
        {tips.map((t) => {
          const a = t.answer!;
          const tone = VERDICT_TONE[a.verdict];
          const fresh = isNewAnswer(t);
          return (
            <li key={t.key}>
              <a className={`sell-link tips-row${fresh ? ' is-new' : ''}`} href={href({ name: 'tips', key: t.key })}>
                <span className={`tips-row-icon tone-${tone}`} aria-hidden="true">
                  <Icon name={tone === 'good' ? 'check' : tone === 'bad' ? 'x' : 'question'} size={14} strokeWidth={2.6} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{tipTitle(t)}</b>
                  <span className="faint">
                    <span className={`tips-verdict tone-${tone}`}>{VERDICT_SHORT[a.verdict]}</span> · {answeredText(t)}
                    {fresh && <span className="sr-only"> · new</span>}
                  </span>
                </span>
                {fresh && <span className="tips-new" aria-hidden="true">New</span>}
                <Icon name="chevron" size={16} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function TipDetail({ tip, headingRef }: { tip: TipRequest; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const a = tip.answer;
  const [marked] = useState(() => isNewAnswer(tip));

  // Opening the answer is reading it: Today stops calling it new. Quietly — a failed write just means it stays "new".
  useEffect(() => {
    if (!marked) return;
    api.markTipSeen(tip.key).then(() => invalidate('tips')).catch(() => {});
  }, [marked, tip.key]);

  const source = TIP_SOURCES.find((s) => s.id === tip.source);
  const hooks = TIP_HOOKS.filter((h) => tip.hooks?.includes(h.id));
  const warnings = tipNotes((tip.source ?? null) as TipSource | null, (tip.hooks ?? []) as TipHook[]).filter((n) => n.tone === 'bad');

  if (!a) {
    const late = isLateTip(tip);
    return (
      <>
        <div className="eyebrow lesson-eyebrow">Your tip · {waitingText(tip).status.toLowerCase()}</div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{late ? `The answer on ${tip.query} is late` : `Claude is looking into ${tip.query}`}</h1>
        <p className="muted plan-lead">{late ? lateTipText(tip) : `It’s on the list for the next daily research. ${ASK_TERMS}`}</p>
        {tip.previous && <PreviousAnswer answer={tip.previous} />}
        <CheckYourself query={tip.previous?.name ?? tip.query} />
        <Heard warnings={warnings} source={source} hooks={hooks} />
        <p className="sell-note">
          <Icon name="info" size={16} />
          <span>This is research, not advice — the app never trades.</span>
        </p>
      </>
    );
  }

  return (
    <PlainWordsProvider reportId={a.reportId} ticker={a.ticker} where={`Claude’s answer on ${tipName(tip)}`}>
      <TipAnswered tip={tip} headingRef={headingRef} warnings={warnings} source={source} hooks={hooks} />
    </PlainWordsProvider>
  );
}

interface HeardProps { warnings: ReturnType<typeof tipNotes>; source: (typeof TIP_SOURCES)[number] | undefined; hooks: typeof TIP_HOOKS }

/** How the tip reached you, and what the tip check flagged about it. */
function Heard({ warnings, source, hooks }: HeardProps) {
  if (!source && !hooks.length) return null;
  return (
    <section className="sell-changed" aria-labelledby="tips-heard">
      <h2 id="tips-heard" className="title-s">How the tip reached you</h2>
      <dl className="tips-heard">
        {source && <><dt>Heard from</dt><dd>{source.label}</dd></>}
        {hooks.length > 0 && <><dt>Caught your eye</dt><dd>{hooks.map((h) => h.label).join(' · ')}</dd></>}
      </dl>
      {warnings.length > 0 && (
        <p className="tips-warn">
          <span className="tip-note-icon tone-bad" aria-hidden="true"><Icon name="x" size={14} strokeWidth={2.6} /></span>
          <span>The tip check flagged {warnings.length > 1 ? `${warnings.length} warning signs` : 'a warning sign'}: {warnings.map((w) => w.title.toLowerCase()).join('; ')}.</span>
        </p>
      )}
    </section>
  );
}

/** The answer you had before asking for an update — kept until the new one comes. */
function PreviousAnswer({ answer: a }: { answer: TipAnswer }) {
  return (
    <section className="sell-changed tips-previous" aria-labelledby="tips-previous">
      <h2 id="tips-previous" className="title-s">What Claude said last time</h2>
      <p><b className={`tips-verdict tone-${VERDICT_TONE[a.verdict]}`}>{VERDICT_LABEL[a.verdict]}.</b> {a.answer}</p>
      <p className="faint">{researchDateLine({ answer: a })}</p>
      {a.reportId && <a className="tips-link" href={href({ name: 'report', id: a.reportId })}>Read the research <Icon name="chevron" size={14} /></a>}
    </section>
  );
}

/** While there's no answer: the four things Claude checks first, each with a search for this company. */
function CheckYourself({ query }: { query: string }) {
  return (
    <section aria-labelledby="tips-self">
      <h2 id="tips-self" className="title-s">What you can check yourself</h2>
      <p className="muted tips-self-lead">The four things Claude looks at first. One weak answer is a reason to look closer, not a final no.</p>
      <ol className="tip-checks tips-self">
        {CLAUDE_CHECKS.map((c, i) => (
          <li key={c.term}>
            <span className="tip-check-n num" aria-hidden="true">{i + 1}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b>{c.title}</b>
              <span className="muted">{c.body}</span>
              <span className="tips-self-links">
                <a className="tip-learn" href={checkSearchUrl(query, c)} target="_blank" rel="noopener noreferrer">
                  Look it up<span className="sr-only">: {c.word} (opens in a new tab)</span> <Icon name="external" size={14} />
                </a>
                <a className="tip-learn is-quiet" href={href({ name: 'learn', term: c.term })}>What does that mean?<span className="sr-only"> ({c.word})</span></a>
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TipAnswered({ tip, headingRef, warnings, source, hooks }: {
  tip: TipRequest; headingRef: React.RefObject<HTMLHeadingElement | null>;
} & HeardProps) {
  const a = tip.answer!;
  const reasons = a.reasons ?? [];
  // The answer and its "Why not" read as one piece: each money word is underlined the first time only.
  const marked = useMarked([a.answer, ...reasons]);
  const tone = VERDICT_TONE[a.verdict];
  return (
    <>
      <div className="eyebrow lesson-eyebrow">Your tip · {answeredText(tip).toLowerCase()}</div>
      <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{tipTitle(tip)}</h1>

      <section className={`story-verdict tone-${tone} tip-verdict tips-answer`} aria-labelledby="tips-verdict">
        <h2 id="tips-verdict" className="tips-answer-label">{VERDICT_LABEL[a.verdict]}</h2>
        <p><Worded text={a.answer} segs={marked?.[0]} /></p>
      </section>

      {a.reportId && (
        <a className="btn primary block" href={href({ name: 'report', id: a.reportId })}>Read the research on {tipName(tip)}</a>
      )}

      {reasons.length > 0 && (
        <section aria-labelledby="tips-why">
          <h2 id="tips-why" className="label-s">Why not</h2>
          <ol className="tips-reasons">
            {reasons.map((r, i) => (
              <li key={r}><span className="tip-check-n num" aria-hidden="true">{i + 1}</span><span><Worded text={r} segs={marked?.[i + 1]} /></span></li>
            ))}
          </ol>
        </section>
      )}

      {a.verdict === 'not-found' && (
        <a className="sell-link" href={href({ name: 'tip', q: tip.query })}>
          <span style={{ flex: 1, minWidth: 0 }}><b>Try again with the ticker</b><span className="faint">The short code it trades under helps Claude find the right company</span></span>
          <Icon name="chevron" size={16} />
        </a>
      )}

      <Heard warnings={warnings} source={source} hooks={hooks} />

      {a.sources && a.sources.length > 0 && (
        <section aria-labelledby="tips-sources">
          <h2 id="tips-sources" className="label-s">What Claude read</h2>
          <ul className="tips-sources">
            {a.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  <span>{s.title}</span><Icon name="external" size={14} /><span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {needsUpdate(tip)
        ? <AskUpdate tip={tip} />
        : <p className="faint tips-fresh">{researchDateLine(tip)}. Companies change — after a month you can ask Claude for an update.</p>}

      <p className="sell-note">
        <Icon name="info" size={16} />
        <span>This is research, not advice — the app never trades.</span>
      </p>
    </>
  );
}

/**
 * An answer older than a month: companies change, so offer to have the daily research look again.
 * Asking keeps how the tip reached you and the old answer; the page turns into "Claude is looking into…" until the update lands.
 */
export function AskUpdate({ tip, onAsked }: { tip: TipRequest; onAsked?: () => void }) {
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const days = daysBetween(`${tip.answer!.date}T12:00:00`);
  const ask = async () => {
    setSending(true);
    setFailed(false);
    try {
      await api.askTip({ query: tip.query, source: tip.source, hooks: tip.hooks });
      onAsked?.();
      invalidate('tips');
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };
  return (
    <section className="tips-update" aria-labelledby={`tips-update-${tip.key}`}>
      <span className="tips-update-icon" aria-hidden="true"><Icon name="calendar" size={18} /></span>
      <div className="tips-update-body">
        <h2 id={`tips-update-${tip.key}`} className="title-s">This answer is {days} days old</h2>
        <p className="muted">Companies change. Ask Claude to look at {tipName(tip)} again. You keep this answer until the new one comes.</p>
        <button type="button" className="btn block" onClick={ask} disabled={sending}>{sending ? 'Asking…' : 'Ask Claude for an update'}</button>
        {failed && <p className="plan-error" role="alert">Couldn’t send that — check your connection and try again.</p>}
      </div>
    </section>
  );
}
