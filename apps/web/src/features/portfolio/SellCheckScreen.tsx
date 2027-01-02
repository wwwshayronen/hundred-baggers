import { FutureNotes } from '../lookback/FutureNotes.tsx';
import { useEffect, useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href, leaveLink, leaveTo, useBackSteps } from '../../app/router.ts';
import {
  LEANING_LABEL, NO_CHANGE, SELL_REASONS, STEP_NAME, sellRecap, canSellPart, changedDetail, changedVerdict, lastKeptLine, readDraft, sellGuide, sellSteps,
  slotMovedOn, soldNote, swapCompareLink, toggleTick, type ChangedPick, type GuideLink, type Leaning, type SellDraft, type SellReason,
} from '../../lib/sellCheck.ts';
import { ComparePicker } from '../compare/ComparePicker.tsx';
import { heldFor } from '../../lib/thesis.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { useToast } from '../../ui/Toast.tsx';
import { StoryCheckCard } from './StoryCheckCard.tsx';
import { beforeLine, heldPromise } from '../../lib/preBuy.ts';
import { NeedMoneyNote } from '../plan/PlanNotes.tsx';
import { FileSince } from '../report/YourFile.tsx';

const toMy10 = () => leaveTo({ name: 'portfolio' });
const draftKey = (slot: number) => `hb:sell:${slot}`;
const clearDraft = (slot: number) => { try { sessionStorage.removeItem(draftKey(slot)); } catch { /* storage off */ } };
const savedDraft = (slot: number) => { try { return sessionStorage.getItem(draftKey(slot)); } catch { return null; } };
const loadDraft = (slot: number, reportId: string) => readDraft(savedDraft(slot), reportId);
const LEANING_CHIP: Record<Leaning, string> = { hold: 'good', 'sell-ok': '', depends: 'ok' };

/**
 * "Thinking of selling?" — a calm two-minute check before a holding leaves your 10:
 * why → what the method says about that reason (with your own reasons and story check) → your call.
 * Full screen, like a lesson: one job at a time.
 */
export function SellCheckScreen({ slot }: { slot: number }) {
  const { data: items, error, reload } = useResource('portfolio', api.portfolio);
  const holding = items?.find((h) => h.slot === slot);
  const [fresh, setFresh] = useState(false);
  const moved = !fresh && !!holding && slotMovedOn(savedDraft(slot), holding.reportId);

  if (!items && !error) {
    return (
      <main className="screen lesson" aria-busy="true">
        <header className="lesson-top"><CloseButton /></header>
        <div className="skeleton" style={{ height: 40, marginTop: 32 }} />
        <div className="skeleton" style={{ height: 360, marginTop: 16 }} />
      </main>
    );
  }
  if (!items && error) {
    return (
      <main className="screen">
        <header className="spread"><CloseButton /></header>
        <LoadError what="your 10" error={error} onRetry={reload} safe="Nothing was sold or changed" />
      </main>
    );
  }
  if (!holding) {
    return (
      <main className="screen">
        <header className="spread"><CloseButton /></header>
        <section className="card stack" style={{ gap: 10 }}>
          <h1 className="title-m">That slot is empty now</h1>
          <p className="muted" style={{ fontSize: 14 }}>
            The stock may already have been moved to your watchlist.
          </p>
          <a className="btn" {...leaveLink({ name: 'portfolio' })}>Back to My 10</a>
        </section>
      </main>
    );
  }
  if (moved) {
    return (
      <main className="screen">
        <header className="spread"><CloseButton onClose={() => { clearDraft(slot); toMy10(); }} /></header>
        <section className="card stack" style={{ gap: 10 }}>
          <h1 className="title-m">That stock has left your 10</h1>
          <p className="muted" style={{ fontSize: 14 }}>{holding.ticker} has its slot now, so there’s nothing left to check. What you wrote about the old one is in its research.</p>
          <button className="btn primary" onClick={() => { clearDraft(slot); toMy10(); }}>See my 10</button>
          <button className="btn ghost" onClick={() => { clearDraft(slot); setFresh(true); }}>Check {holding.ticker} instead</button>
        </section>
      </main>
    );
  }
  return <SellFlow holding={holding} key={holding.reportId} />;
}

function CloseButton({ onClose = toMy10 }: { onClose?: () => void }) {
  return <button className="icon-btn" onClick={onClose} aria-label="Close — keep everything as it is"><Icon name="close" /></button>;
}

function SellFlow({ holding: h }: { holding: PortfolioItem }) {
  const { data: report } = useResource(`report:${h.reportId}`, () => api.report(h.reportId));
  // Coming back from Compare, a lesson or the bumpy road resumes the same step.
  const [draft] = useState(() => loadDraft(h.slot, h.reportId));
  const [reason, setReason] = useState<SellReason | null>(draft?.reason ?? null);
  const [step, setStep] = useState(draft?.step ?? 0);
  // A resumed check still has the steps before it to go back to.
  useBackSteps(step, setStep, { before: Array.from({ length: draft?.step ?? 0 }, (_, i) => i) });
  const [choice, setChoice] = useState<SellDraft['choice']>(draft?.choice ?? null);
  const [words, setWords] = useState(draft?.words ?? '');
  const [changed, setChanged] = useState<ChangedPick>(draft?.changed ?? NO_CHANGE);
  const [other, setOther] = useState<SellDraft['other']>(draft?.other ?? null);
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
  const rethinkItems = report?.killSwitches ?? [];
  const detail = reason === 'story-broke' ? changedDetail(changed, rethinkItems) : reason === 'better-idea' && other ? `swapping to ${other.ticker}` : '';
  const note = reason ? soldNote(reason, words, 300, detail) : '';
  const close = () => { clearDraft(h.slot); toMy10(); };
  const before = lastKeptLine(h.kept);
  // The check-up card says the same as the one-line summary, so show one or the other.
  const showCheck = !!guide?.offerStoryCheck && !!report && hasLists(report);

  useEffect(() => {
    if (step > 0) headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { clearDraft(h.slot); toMy10(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [h.slot]);

  useEffect(() => {
    if (!reason) return;
    const d: SellDraft = { reportId: h.reportId, reason, step, choice, words, changed, other, at: Date.now() };
    try { sessionStorage.setItem(draftKey(h.slot), JSON.stringify(d)); } catch { /* storage off: the flow still works, it just won't resume */ }
  }, [h.slot, h.reportId, reason, step, choice, words, changed, other]);

  const finish = async () => {
    if (!reason || !decision) return;
    setBusy(true);
    if (decision === 'keep' || decision === 'part') {
      // Remembered on the holding ("you thought about selling on 3 Dec and kept it"); a failed save doesn't block keeping.
      await api.recordKept(h.slot, reason, decision === 'part' ? { part: true } : undefined).then(() => invalidate('portfolio')).catch(() => undefined);
      toast(decision === 'part' ? `${h.ticker} stays in your 10 — sell the part you need in your broker app` : `You kept ${h.ticker} — saved in its check-up`);
      close();
      return;
    }
    try {
      await api.removeHolding(h.slot, { note, reason });
      clearDraft(h.slot);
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
      label: !decision ? 'Make your call' : decision === 'keep' ? `Keep ${h.ticker}`
        : decision === 'part' ? `Keep ${h.ticker} in my 10` : reason === 'mistake' ? `Remove ${h.ticker}` : `Sell — free slot ${h.slot}`,
      disabled: !decision || busy, onClick: finish,
    };

  return (
    <main className="screen lesson sell">
      <header className="lesson-top">
        <CloseButton onClose={close} />
        <div className="lesson-progress" role="progressbar" aria-label="Sell check progress"
          aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${steps.length}: ${STEP_NAME[page]}`}>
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
            <FileSince report={report} />
            {before && <p className="sell-before"><Icon name="anchor" size={16} /><span>{before}</span></p>}
            <div className="lesson-options" role="radiogroup" aria-label="Your reason" onKeyDown={onRadioKeys}>
              {SELL_REASONS.map((r, i) => (
                <button key={r.id} type="button" role="radio" aria-checked={reason === r.id} tabIndex={tabStop(reason, r.id, i === 0)}
                  className={`lesson-option sell-option${reason === r.id ? ' on' : ''}`} onClick={() => { if (r.id !== reason) { setReason(r.id); setChoice(null); setChanged(NO_CHANGE); setOther(null); } }}>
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

            {reason === 'need-money' && <NeedMoneyNote />}

            <WhyYouBought holding={h} reason={reason} />
            <FutureNotes moment="sell" about={h.reportId} ticker={h.ticker} />

            {/* The sharper step for this reason comes first: it's the one thing to do on this page. */}
            {guide.extra === 'changed' && rethinkItems.length > 0 && (
              <WhatHappened items={rethinkItems} pick={changed} onChange={setChanged} />
            )}
            {guide.extra === 'swap' && (
              <>
                <SwapPicker reportId={h.reportId} ticker={h.ticker} other={other} onPick={setOther} />
                {other && <GuideLinks links={[swapCompareLink(h.reportId, other, h.ticker)]} />}
              </>
            )}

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

            {/* Before a pick, Compare still works: you choose the other stock there. */}
            <GuideLinks links={guide.extra === 'swap' ? (other ? [] : [swapCompareLink(h.reportId, null, h.ticker)]) : guide.links} />
          </>
        )}

        {page === 'decide' && reason && (
          <>
            <div className="eyebrow lesson-eyebrow">{h.ticker} · your call</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">
              {reason === 'mistake' ? `Take ${h.ticker} out of your 10?` : 'What do you want to do?'}
            </h1>
            {reason !== 'mistake' && <Recap rows={sellRecap(reason, { ticked: changed.ticked.filter((i) => i < rethinkItems.length).length, changedOther: changed.other, other: other?.ticker ?? null, listLen: rethinkItems.length })} />}
            {reason !== 'mistake' && (
              <div className="lesson-options" role="radiogroup" aria-label="Your call" onKeyDown={onRadioKeys}>
                <button type="button" role="radio" aria-checked={choice === 'keep'} tabIndex={tabStop(choice, 'keep', true)}
                  className={`lesson-option sell-option${choice === 'keep' ? ' on' : ''}`} onClick={() => setChoice('keep')}>
                  <span className="sell-radio" aria-hidden="true" />
                  <span style={{ flex: 1 }}><b>Keep holding</b><span className="faint">Your reasons stay, and this moment is saved in its check-up</span></span>
                </button>
                {canSellPart(reason) && (
                  <button type="button" role="radio" aria-checked={choice === 'part'} tabIndex={tabStop(choice, 'part', false)}
                    className={`lesson-option sell-option${choice === 'part' ? ' on' : ''}`} onClick={() => setChoice('part')}>
                    <span className="sell-radio" aria-hidden="true" />
                    <span style={{ flex: 1 }}><b>Sell only part — keep it in my 10</b><span className="faint">Take out what you need; the rest keeps working</span></span>
                  </button>
                )}
                <button type="button" role="radio" aria-checked={choice === 'sell'} tabIndex={tabStop(choice, 'sell', false)}
                  className={`lesson-option sell-option${choice === 'sell' ? ' on' : ''}`} onClick={() => setChoice('sell')}>
                  <span className="sell-radio" aria-hidden="true" />
                  <span style={{ flex: 1 }}><b>Sell and free the slot</b><span className="faint">It moves to your watchlist marked “Sold” — your reasons and check-ups stay in its file</span></span>
                </button>
              </div>
            )}
            {decision === 'part' && (
              <p className="sell-note">
                <Icon name="info" size={16} />
                <span>This app never trades and doesn’t track amounts. Sell the part you need in your broker app — {h.ticker} stays in your 10, and this moment is saved in its check-up.</span>
              </p>
            )}
            {decision === 'sell' && (
              <div className="stack" style={{ gap: 12 }}>
                {reason !== 'mistake' && (
                  <div className="stack" style={{ gap: 6 }}>
                    <label htmlFor="sell-words" className="title-s">Why, in a few words <span className="faint" style={{ fontWeight: 400 }}>· optional</span></label>
                    <textarea id="sell-words" className="input" rows={2} maxLength={240} value={words}
                      placeholder="e.g. They lost their biggest customer" onChange={(e) => setWords(e.target.value)} />
                    <p className="faint" style={{ fontSize: 12 }}>Kept on your watchlist as “{note}” — so future you knows why.</p>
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

/** What you looked at, in view while you decide. */
function Recap({ rows }: { rows: ReturnType<typeof sellRecap> }) {
  if (!rows.length) return null;
  return (
    <section className="sell-recap" aria-label="What you looked at">
      <dl>
        {rows.map((r) => (
          <div key={r.label} className="sell-recap-row">
            <dt>{r.label}</dt>
            <dd className={r.tone ? `tone-text-${r.tone}` : undefined}>{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function GuideLinks({ links }: { links: GuideLink[] }) {
  if (!links.length) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {links.map((l) => (
        <a key={l.label} className="sell-link" href={href(l.to)}>
          <span style={{ flex: 1, minWidth: 0 }}><b>{l.label}</b><span className="faint">{l.hint}</span></span>
          <Icon name="chevron" size={16} />
        </a>
      ))}
    </div>
  );
}

/** "Something changed": tick what actually happened from the research's own "rethink if" list. */
function WhatHappened({ items, pick, onChange }: { items: string[]; pick: ChangedPick; onChange: (p: ChangedPick) => void }) {
  const v = changedVerdict(pick, items.length);
  return (
    <section className="sell-changed" aria-labelledby="sell-changed-head">
      <h2 id="sell-changed-head" className="title-s">What happened?</h2>
      <p className="faint" style={{ fontSize: 13, marginTop: 2 }}>The research’s “rethink if this happens” list. Tick any that did — from results or news, not the price.</p>
      <div className="sell-ticks" role="group" aria-labelledby="sell-changed-head">
        {items.map((t, i) => {
          const on = pick.ticked.includes(i);
          return (
            <button key={i} type="button" role="checkbox" aria-checked={on} className={`sell-tick${on ? ' on' : ''}`} onClick={() => onChange(toggleTick(pick, i))}>
              <span className="sell-box" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
              <span>{t}</span>
            </button>
          );
        })}
        <button type="button" role="checkbox" aria-checked={pick.other} className={`sell-tick${pick.other ? ' on' : ''}`} onClick={() => onChange({ ...pick, other: !pick.other })}>
          <span className="sell-box" aria-hidden="true">{pick.other && <Icon name="check" size={14} />}</span>
          <span>Something else — not on this list</span>
        </button>
      </div>
      <div aria-live="polite">
        {v && (
          <div className={`story-verdict tone-${v.tone}`}>
            <b>{v.title}</b>
            <p>{v.body}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/** "A better idea": which stock would take the slot — then Compare opens with both. */
function SwapPicker({ reportId, ticker, other, onPick }: {
  reportId: string; ticker: string; other: SellDraft['other']; onPick: (o: SellDraft['other']) => void;
}) {
  const [open, setOpen] = useState(!other);
  return (
    <section className="sell-changed" aria-labelledby="sell-swap-head">
      <h2 id="sell-swap-head" className="title-s">Which stock would take its place?</h2>
      {other && !open ? (
        <div className="sell-swap">
          <span className="avatar">{other.ticker.slice(0, 4)}</span>
          <span style={{ flex: 1, minWidth: 0 }}><b>{other.ticker} instead of {ticker}</b><span className="faint">Your pick to weigh against it</span></span>
          <button type="button" className="btn ghost" onClick={() => setOpen(true)} aria-label={`Change the stock — now ${other.ticker}`}>Change</button>
        </div>
      ) : (
        <>
          <p className="faint" style={{ fontSize: 13, marginTop: 2 }}>Stocks Claude researched for you that aren’t in your 10.</p>
          <ComparePicker exclude={reportId} current={other?.id} outsideMy10 onPick={(id, t) => { onPick({ id, ticker: t }); setOpen(false); }} />
        </>
      )}
    </section>
  );
}

const hasLists = (r: Report) => r.mustGoRight.length > 0 || r.killSwitches.length > 0;

function WhyYouBought({ holding: h, reason }: { holding: PortfolioItem; reason: SellReason | null }) {
  // After a big drop, what you said about exactly that; otherwise all you answered before buying.
  const said = (reason === 'price-drop' && heldPromise(h.before)) || beforeLine(h.before);
  return (
    <section className="sell-quote" aria-labelledby="sell-why">
      <h2 id="sell-why" className="label-s">Why you bought it</h2>
      {h.note
        ? <blockquote>“{h.note}”</blockquote>
        : <p className="muted" style={{ fontSize: 14 }}>You didn’t write it down when you bought it. Is the reason you had then still true?</p>}
      {said && <p className="before-line">{said}</p>}
      <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>Bought {heldFor(h.addedAt) === 'today' ? 'today' : `${heldFor(h.addedAt)} ago`}.</p>
    </section>
  );
}
