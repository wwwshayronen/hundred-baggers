import { useEffect, useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href, navigate } from '../../app/router.ts';
import { LEANING_LABEL, SELL_REASONS, lastKeptLine, sellGuide, sellSteps, soldNote, type Leaning, type SellReason } from '../../lib/sellCheck.ts';
import { heldFor } from '../../lib/thesis.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { StoryCheckCard } from './StoryCheckCard.tsx';

const toMy10 = () => navigate({ name: 'portfolio' });
const LEANING_CHIP: Record<Leaning, string> = { hold: 'good', 'sell-ok': '', depends: 'ok' };

/**
 * "Thinking of selling?" — a calm two-minute check before a holding leaves your 10:
 * why → what the method says about that reason (with your own reasons and story check) → your call.
 * Full screen, like a lesson: one job at a time.
 */
export function SellCheckScreen({ slot }: { slot: number }) {
  const { data: items, error } = useResource('portfolio', api.portfolio);
  const holding = items?.find((h) => h.slot === slot);

  if (!items && !error) {
    return (
      <main className="screen lesson" aria-busy="true">
        <header className="lesson-top"><CloseButton /></header>
        <div className="skeleton" style={{ height: 40, marginTop: 32 }} />
        <div className="skeleton" style={{ height: 360, marginTop: 16 }} />
      </main>
    );
  }
  if (!holding) {
    return (
      <main className="screen">
        <header className="spread"><CloseButton /></header>
        <section className="card stack" style={{ gap: 10 }}>
          <h1 className="title-m">{error ? 'We couldn’t load your 10' : 'That slot is empty now'}</h1>
          <p className="muted" style={{ fontSize: 14 }}>
            {error ? 'Check your connection and try again.' : 'The stock may already have been moved to your watchlist.'}
          </p>
          <a className="btn" href={href({ name: 'portfolio' })}>Back to My 10</a>
        </section>
      </main>
    );
  }
  return <SellFlow holding={holding} key={holding.reportId} />;
}

function CloseButton() {
  return <button className="icon-btn" onClick={toMy10} aria-label="Close — keep everything as it is"><Icon name="close" /></button>;
}

function SellFlow({ holding: h }: { holding: PortfolioItem }) {
  const { data: report } = useResource(`report:${h.reportId}`, () => api.report(h.reportId));
  const [reason, setReason] = useState<SellReason | null>(null);
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<'keep' | 'sell' | null>(null);
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const toast = useToast();

  const steps = sellSteps(reason);
  const page = steps[step]!;
  const guide = reason ? sellGuide(reason, {
    reportId: h.reportId, addedAt: h.addedAt, storyCheck: h.storyCheck,
    keepLen: report?.mustGoRight.length ?? 0, rethinkLen: report?.killSwitches.length ?? 0,
  }) : null;
  const decision = reason === 'mistake' ? 'sell' : choice;
  const before = lastKeptLine(h.kept);
  // The check-up card says the same as the one-line summary, so show one or the other.
  const showCheck = !!guide?.offerStoryCheck && !!report && hasLists(report);

  useEffect(() => {
    if (step > 0) headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') toMy10(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const finish = async () => {
    if (!reason || !decision) return;
    setBusy(true);
    if (decision === 'keep') {
      // Remembered on the holding ("you thought about selling on 3 Dec and kept it"); a failed save doesn't block keeping.
      await api.recordKept(h.slot, reason).then(() => invalidate('portfolio')).catch(() => undefined);
      toast(`You kept ${h.ticker} — saved in its check-up`);
      toMy10();
      return;
    }
    try {
      await api.removeHolding(h.slot, { note: soldNote(reason, words), reason });
      invalidate('portfolio', 'today', 'reports');
      toast(`${h.ticker} moved to your watchlist — slot ${h.slot} is free`);
      toMy10();
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  };

  const primary =
    page === 'why' ? { label: reason ? 'Continue' : 'Pick a reason', disabled: !reason, onClick: () => setStep(1) }
    : page === 'think' ? { label: 'I’ve thought it through', disabled: false, onClick: () => setStep(2) }
    : {
      label: !decision ? 'Make your call' : decision === 'keep' ? `Keep ${h.ticker}` : reason === 'mistake' ? `Remove ${h.ticker}` : `Sell — free slot ${h.slot}`,
      disabled: !decision || busy, onClick: finish,
    };

  return (
    <main className="screen lesson sell">
      <header className="lesson-top">
        <CloseButton />
        <div className="lesson-progress" role="progressbar" aria-label="Sell check progress"
          aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((s, i) => <span key={s} className={i <= step ? 'on' : undefined} />)}
        </div>
      </header>

      <div className="lesson-page" key={page}>
        {page === 'why' && (
          <>
            <div className="eyebrow lesson-eyebrow">Thinking of selling? · {h.ticker}</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">What’s making you think about selling?</h1>
            <p className="muted sell-lead">
              No wrong answers. You’ve held {h.name} for {heldFor(h.addedAt)} — your reason decides what’s worth checking before you decide.
            </p>
            {before && <p className="sell-before"><Icon name="anchor" size={16} /><span>{before}</span></p>}
            <div className="lesson-options" role="radiogroup" aria-label="Your reason">
              {SELL_REASONS.map((r) => (
                <button key={r.id} type="button" role="radio" aria-checked={reason === r.id}
                  className={`lesson-option sell-option${reason === r.id ? ' on' : ''}`} onClick={() => { setReason(r.id); setChoice(null); }}>
                  <span className="sell-radio" aria-hidden="true" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>{r.label}</b>
                    <span className="faint">{r.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {page === 'think' && guide && (
          <>
            <span className={`chip ${LEANING_CHIP[guide.leaning]} sell-leaning`}>{LEANING_LABEL[guide.leaning]}</span>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{guide.title}</h1>
            <p className="lesson-body">{guide.body}</p>

            <WhyYouBought holding={h} />

            {guide.storyLine && !showCheck && (
              <p className={`sell-story tone-${guide.storyLine.tone === 'none' ? 'ok' : guide.storyLine.tone}`}>
                <Icon name="calendar" size={16} /> <span>{guide.storyLine.text}</span>
              </p>
            )}

            {guide.questions.length > 0 && (
              <section aria-labelledby="sell-questions">
                <h2 id="sell-questions" className="label-s">Ask yourself</h2>
                <ol className="sell-questions">
                  {guide.questions.map((q, i) => <li key={q}><span className="course-recap-num" aria-hidden="true">{i + 1}</span><span>{q}</span></li>)}
                </ol>
              </section>
            )}

            {showCheck && report && <StoryCheckCard holding={h} report={report} />}

            {guide.links.length > 0 && (
              <div className="stack" style={{ gap: 8 }}>
                {guide.links.map((l) => (
                  <a key={l.label} className="sell-link" href={href(l.to)}>
                    <span style={{ flex: 1, minWidth: 0 }}><b>{l.label}</b><span className="faint">{l.hint}</span></span>
                    <Icon name="chevron" size={16} />
                  </a>
                ))}
              </div>
            )}
          </>
        )}

        {page === 'decide' && reason && (
          <>
            <div className="eyebrow lesson-eyebrow">{h.ticker} · your call</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">
              {reason === 'mistake' ? `Take ${h.ticker} out of your 10?` : 'What do you want to do?'}
            </h1>
            {reason !== 'mistake' && (
              <div className="lesson-options" role="radiogroup" aria-label="Your call">
                <button type="button" role="radio" aria-checked={choice === 'keep'}
                  className={`lesson-option sell-option${choice === 'keep' ? ' on' : ''}`} onClick={() => setChoice('keep')}>
                  <span className="sell-radio" aria-hidden="true" />
                  <span style={{ flex: 1 }}><b>Keep holding</b><span className="faint">Your reasons stay, and this moment is saved in its check-up</span></span>
                </button>
                <button type="button" role="radio" aria-checked={choice === 'sell'}
                  className={`lesson-option sell-option${choice === 'sell' ? ' on' : ''}`} onClick={() => setChoice('sell')}>
                  <span className="sell-radio" aria-hidden="true" />
                  <span style={{ flex: 1 }}><b>Sell and free the slot</b><span className="faint">It moves to your watchlist marked “Sold”, with your reason</span></span>
                </button>
              </div>
            )}
            {decision === 'sell' && (
              <div className="stack" style={{ gap: 12 }}>
                {reason !== 'mistake' && (
                  <div className="stack" style={{ gap: 6 }}>
                    <label htmlFor="sell-words" className="title-s">Why, in a few words <span className="faint" style={{ fontWeight: 400 }}>· optional</span></label>
                    <textarea id="sell-words" className="input" rows={2} maxLength={240} value={words}
                      placeholder="e.g. They lost their biggest customer" onChange={(e) => setWords(e.target.value)} />
                    <p className="faint" style={{ fontSize: 12 }}>Kept on your watchlist as “{soldNote(reason, words)}” — so future you knows why.</p>
                  </div>
                )}
                <p className="sell-note">
                  <Icon name="info" size={16} />
                  <span>This app never trades. To actually sell, use your broker app — this only updates your 10.</span>
                </p>
              </div>
            )}
          </>
        )}
      </div>

      <footer className="lesson-foot">
        <div className="lesson-actions">
          {step > 0 && <button className="btn" onClick={() => setStep((s) => s - 1)} aria-label="Previous step"><Icon name="back" size={18} /></button>}
          <button className={`btn block ${decision === 'sell' && page === 'decide' ? 'sell-confirm' : 'primary'}`} onClick={primary.onClick} disabled={primary.disabled}>
            {primary.label}
          </button>
        </div>
      </footer>
    </main>
  );
}

const hasLists = (r: Report) => r.mustGoRight.length > 0 || r.killSwitches.length > 0;

function WhyYouBought({ holding: h }: { holding: PortfolioItem }) {
  return (
    <section className="sell-quote" aria-labelledby="sell-why">
      <h2 id="sell-why" className="label-s">Why you bought it</h2>
      {h.note
        ? <blockquote>“{h.note}”</blockquote>
        : <p className="muted" style={{ fontSize: 14 }}>You didn’t write it down when you bought it. Is the reason you had then still true?</p>}
      <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>Bought {heldFor(h.addedAt) === 'today' ? 'today' : `${heldFor(h.addedAt)} ago`}.</p>
    </section>
  );
}
