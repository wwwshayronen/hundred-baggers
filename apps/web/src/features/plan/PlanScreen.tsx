import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { api, useDemo, useResource } from '../../api/index.ts';
import { goBack, href, leaveTo, useBackSteps } from '../../app/router.ts';
import { money } from '../../lib/format.ts';
import {
  AMOUNT_PRESETS, DEFAULT_RULES, PLAN_STEPS, READINESS_COPY, READY_ANSWERS, READY_CHECKS, RULES, SMALL_BUY, STEP_NAME,
  MIN_TOTAL, RECHECK_DAYS, amountIssue, monthlyIssue, presetLabel, makePlan, recheckDue, pacingLine, parseAmount, perStock, readiness, slotMath, type MoneyPlan, type ReadyAnswer, type ReadyId, type RuleId,
} from '../../lib/moneyPlan.ts';
import { Icon } from '../../ui/Icon.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { useToast } from '../../ui/Toast.tsx';
import { keepPlanAsIs, saveMoneyPlan, useMoneyPlan } from './planStore.ts';

const leave = () => goBack({ name: 'portfolio' });
const usd = (n: number) => money(n, { compact: false });
const shortDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const toText = (n: number) => (n > 0 ? n.toLocaleString('en-US') : '');

/**
 * "Your money plan" — before money goes in: are you ready → how much for your 10 → your plan and your own rules.
 * Full screen, one job at a time, like a lesson. Saved on the device and, when signed in, in the account.
 */
export function PlanScreen({ step }: { step?: 'ready' }) {
  const saved = useMoneyPlan();
  return <PlanFlow saved={saved} recheck={step === 'ready'} key={`${saved?.savedAt ?? 'new'}${step ?? ''}`} />;
}

function PlanFlow({ saved, recheck }: { saved: MoneyPlan | null; recheck: boolean }) {
  const demo = useDemo();
  const toast = useToast();
  const { data: holdings } = useResource('portfolio', api.portfolio);
  const [step, setStep] = useState(saved && !recheck ? 2 : 0);
  const [ready, setReady] = useState<MoneyPlan['ready']>(saved?.ready ?? {});
  const [amountText, setAmountText] = useState(toText(saved?.total ?? 0));
  const [monthlyText, setMonthlyText] = useState(toText(saved?.monthly ?? 0));
  const [rules, setRules] = useState<RuleId[]>(saved?.rules ?? [...DEFAULT_RULES]);
  const [touched, setTouched] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const page = PLAN_STEPS[step]!;
  const verdict = readiness(ready);
  const total = parseAmount(amountText);
  const monthly = parseAmount(monthlyText) ?? 0;
  const issue = amountIssue(total);
  const monthlyBad = monthlyIssue(monthlyText);
  const unreadable = !!amountText.trim() && total === null;
  const answered = READY_CHECKS.filter((c) => ready[c.id]).length;
  const plan = useMemo(() => (total && !issue ? makePlan({ ready, total, monthly, rules }) : null), [ready, total, issue, monthly, rules]);
  const dirty = !saved || !plan || JSON.stringify({ ...saved, savedAt: '' }) !== JSON.stringify({ ...plan, savedAt: '' });

  useEffect(() => {
    if (step > 0 || touched) headingRef.current?.focus();
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const answer = (id: ReadyId, a: ReadyAnswer) => { setReady((r) => ({ ...r, [id]: a })); setTouched(true); };
  const toggleRule = (id: RuleId) => setRules((rs) => (rs.includes(id) ? rs.filter((r) => r !== id) : [...rs, id]));
  const go = (n: number) => { setTouched(true); setStep(n); };
  useBackSteps(step, go);

  const save = () => {
    if (!plan) return;
    if (dirty) {
      saveMoneyPlan(plan, demo);
      const now = readiness(plan.ready).level;
      const was = saved ? readiness(saved.ready).level : null;
      toast(
        was === 'not-yet' && now !== 'not-yet' ? 'Plan updated — you’re ready to start'
        : demo ? 'Your plan is saved for the demo' : 'Your plan is saved — on any device you sign in to',
      );
    } else if (saved && recheckDue(saved)) {
      keepPlanAsIs(saved, demo);
      toast(`Got it — we’ll check in again in ${RECHECK_DAYS} days`);
    }
    leaveTo({ name: 'portfolio' });
  };

  const primary =
    page === 'ready' ? { label: answered < READY_CHECKS.length ? `Answer all 4 · ${answered} done` : 'Continue', disabled: answered < READY_CHECKS.length, onClick: () => go(1) }
    : page === 'amount' ? {
      label: issue === 'empty' ? 'Type an amount' : issue === 'too-small' ? 'Try a bigger amount' : issue === 'too-big' ? 'That’s more than this plan handles'
        : monthlyBad ? 'Check the monthly amount' : 'See my plan',
      disabled: !!issue || !!monthlyBad, onClick: () => go(2),
    }
    : { label: saved && !dirty ? 'Done' : 'Save my plan', disabled: !plan, onClick: save };

  return (
    <main className="screen lesson plan">
      <header className="lesson-top">
        <button className="icon-btn" onClick={leave} aria-label={saved ? 'Close — keep your plan as it was' : 'Close — nothing is saved'}><Icon name="close" /></button>
        <div className="lesson-progress" role="progressbar" aria-label="Money plan progress"
          aria-valuemin={1} aria-valuemax={PLAN_STEPS.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${PLAN_STEPS.length}: ${STEP_NAME[page]}`}>
          {PLAN_STEPS.map((s, i) => <span key={s} className={i <= step ? 'on' : undefined} />)}
        </div>
      </header>

      <div className="lesson-page" key={page}>
        {page === 'ready' && (
          <>
            <div className="eyebrow lesson-eyebrow">{recheck && saved ? 'Your money plan · checking in' : 'Your money plan · 2 min'}</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{recheck && saved ? 'Anything changed?' : 'Before any money goes in'}</h1>
            <p className="muted plan-lead">
              {recheck && saved
                ? `Your answers from ${shortDay(saved.savedAt)} are filled in. Change any that are different now — the rest of your plan stays as it is.`
                : 'Four honest questions. Small companies swing hard — these decide whether you can hold on long enough for a winner to grow.'}
            </p>
            <div className="plan-checks">
              {READY_CHECKS.map((c) => (
                <section key={c.id} className="plan-check" aria-labelledby={`q-${c.id}`}>
                  <h2 id={`q-${c.id}`} className="title-s">{c.question}</h2>
                  <p id={`h-${c.id}`} className="faint plan-hint">{c.hint}</p>
                  <div className="story-answers" role="radiogroup" aria-labelledby={`q-${c.id}`} aria-describedby={`h-${c.id}`} onKeyDown={onRadioKeys}>
                    {READY_ANSWERS.map((a, i) => (
                      <button key={a.id} type="button" role="radio" aria-checked={ready[c.id] === a.id} tabIndex={tabStop(ready[c.id] ?? null, a.id, i === 0)}
                        className={`story-answer ${ready[c.id] === a.id ? `on-${a.id === 'yes' ? 'good' : a.id === 'no' ? 'bad' : 'unsure'}` : ''}`}
                        onClick={() => answer(c.id, a.id)}>
                        {a.label}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}

        {page === 'amount' && (
          <form noValidate onSubmit={(e) => { e.preventDefault(); if (!primary.disabled) primary.onClick(); }}>
            <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
            <div className="eyebrow lesson-eyebrow">Your money plan</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">How much for your 10?</h1>
            <p className="muted plan-lead">
              The total for all 10 stocks together, added over time — not all at once. Many people keep most of their long-term
              savings in a low-cost index fund and use a smaller slice for picks like these.
            </p>
            {verdict.level === 'start-small' && (
              <p className="sell-before plan-warn"><Icon name="info" size={16} /><span>You said a big drop would be hard. Pick an amount you could see halved and still sleep.</span></p>
            )}
            <div className="field">
              <label htmlFor="plan-total" className="title-s plan-label">Money set aside for your 10</label>
              <div className="plan-money">
                <span aria-hidden="true">$</span>
                <input id="plan-total" className="input num" inputMode="decimal" autoComplete="off" placeholder="5,000"
                  aria-describedby="plan-total-help" aria-invalid={unreadable || issue === 'too-small' || issue === 'too-big'} value={amountText} onChange={(e) => setAmountText(e.target.value)} />
              </div>
              <div className="plan-presets" role="group" aria-label="Quick amounts">
                {AMOUNT_PRESETS.map((n) => (
                  <button key={n} type="button" className={`chip plan-preset${total === n ? ' on' : ''}`} aria-pressed={total === n} onClick={() => setAmountText(toText(n))}>
                    {presetLabel(n)}
                  </button>
                ))}
              </div>
              <p id="plan-total-help" className={`plan-each${unreadable || issue === 'too-small' || issue === 'too-big' ? ' plan-error' : ''}`} aria-live="polite">
                {total && !issue ? (
                  <>About <b className="num">{usd(perStock(total))}</b> per stock — a tenth each.</>
                ) : issue === 'too-big' ? 'That’s more than this plan is built for — try a smaller number.'
                  : unreadable ? 'Type a number, like 5000 or 5k.'
                  : issue === 'too-small' ? `A tenth of that is too small to buy — try at least ${usd(MIN_TOTAL)}.`
                  : 'Each stock gets about a tenth.'}
              </p>
              {total && !issue && perStock(total) < SMALL_BUY && (
                <p className="sell-note"><Icon name="info" size={16} /><span>Small buys are fine — check your broker has no fee per trade and lets you buy part of a share, or fees eat the gains.</span></p>
              )}
            </div>
            <div className="field">
              <label htmlFor="plan-monthly" className="title-s plan-label">Added every month <span className="faint" style={{ fontWeight: 400 }}>· optional</span></label>
              <div className="plan-money">
                <span aria-hidden="true">$</span>
                <input id="plan-monthly" className="input num" inputMode="decimal" autoComplete="off" placeholder="0"
                  aria-describedby="plan-monthly-help" aria-invalid={!!monthlyBad} value={monthlyText} onChange={(e) => setMonthlyText(e.target.value)} />
              </div>
              <p id="plan-monthly-help" className={`plan-each${monthlyBad ? ' plan-error' : ''}`} aria-live="polite">
                {monthlyBad === 'unreadable' ? 'Type a number, like 200 — or leave it empty.'
                  : monthlyBad === 'too-big' ? 'That’s more than this plan is built for — try a smaller number.'
                  : 'Leave empty if you’ll add money now and then instead.'}
              </p>
            </div>
          </form>
        )}

        {page === 'plan' && plan && (
          <PlanSummary plan={plan} owned={holdings?.length ?? null} headingRef={headingRef} rules={rules} onToggleRule={toggleRule}
            onEdit={(n) => go(n)} />
        )}
      </div>

      <footer className="lesson-foot">
        <div className="lesson-actions">
          {step > 0 && <button className="btn" onClick={() => go(step - 1)} aria-label="Previous step"><Icon name="back" size={18} /></button>}
          <button className="btn block primary" onClick={primary.onClick} disabled={primary.disabled}>{primary.label}</button>
        </div>
      </footer>
    </main>
  );
}

function PlanSummary({ plan, owned, headingRef, rules, onToggleRule, onEdit }: {
  plan: MoneyPlan; owned: number | null; headingRef: RefObject<HTMLHeadingElement | null>;
  rules: RuleId[]; onToggleRule: (id: RuleId) => void; onEdit: (step: number) => void;
}) {
  const demo = useDemo();
  const verdict = readiness(plan.ready);
  const copy = verdict.level === 'unanswered' ? null : READINESS_COPY[verdict.level];
  const m = slotMath(plan.total);
  return (
    <>
      <div className="eyebrow lesson-eyebrow">Your money plan</div>
      <h1 ref={headingRef} tabIndex={-1} className="lesson-title">Your plan for the 10</h1>

      {copy && (
        <section className={`story-verdict tone-${copy.tone} plan-verdict`} aria-label="Are you ready?">
          <b>{copy.title}</b>
          <p>{copy.body}</p>
          {verdict.level === 'not-yet' && (
            <ol className="plan-todo">
              {verdict.todo.map((c) => <li key={c.id}><b>{c.todo.title}</b><span>{c.todo.body}</span></li>)}
            </ol>
          )}
          <button type="button" className="plan-edit" onClick={() => onEdit(0)}>Change answers</button>
        </section>
      )}

      <section className="plan-card" aria-labelledby="plan-each-head">
        <div className="spread" style={{ alignItems: 'flex-start' }}>
          <div>
            <h2 id="plan-each-head" className="faint plan-card-label">Each stock</h2>
            <div className="plan-big num">{usd(m.each)}</div>
            <p className="muted plan-sub"><span className="num">{usd(plan.total)}</span> for your 10</p>
            {plan.monthly > 0 && <p className="muted plan-sub plan-sub-2"><span className="num">+{usd(plan.monthly)}</span> added each month</p>}
          </div>
          <button type="button" className="btn small ghost" onClick={() => onEdit(1)} aria-label="Change the amount">Change</button>
        </div>
        {owned !== null && owned > 0 && (
          <p className="plan-owned">You already own {owned} of 10 — about <b className="num">{usd(m.each * Math.min(owned, 10))}</b> of the plan, if they’re about equal.</p>
        )}
        <p className="plan-pace">{pacingLine(plan.total, plan.monthly)}</p>
      </section>

      <section aria-labelledby="plan-math-head">
        <h2 id="plan-math-head" className="label-s">The honest math of one stock</h2>
        <dl className="plan-math">
          <div><dt>If it halves<span className="faint">Common, even for winners</span></dt><dd className="tone-text-bad"><span className="num">−{usd(m.halved)}</span></dd></div>
          <div><dt>If it goes to zero<span className="faint">It happens to small companies</span></dt><dd className="tone-text-bad"><span className="num">−{usd(m.worstOne)}</span></dd></div>
          <div className="plan-math-win"><dt>If it becomes a 100-bagger<span className="faint">Rare — and usually over 10+ years</span></dt><dd className="tone-text-good"><span className="num">{usd(m.each)} → {usd(m.oneHundredBagger)}</span></dd></div>
        </dl>
        <p className="faint plan-foot">That’s why the 10 are equal: losing one costs a tenth, and one big winner can carry the rest. Most picks won’t be 100-baggers, and the ones that do usually halve along the way.</p>
        <a className="sell-link" href={href({ name: 'simulate' })}>
          <span style={{ flex: 1, minWidth: 0 }}><b>See what 10 stocks could become</b><span className="faint">Best, mediocre and worst cases, next to an index fund</span></span>
          <Icon name="chevron" size={16} />
        </a>
      </section>

      <section className="sell-changed" aria-labelledby="plan-rules-head">
        <h2 id="plan-rules-head" className="title-s">Your rules</h2>
        <p className="faint" style={{ fontSize: 13, marginTop: 2 }}>Promises to future you, for the day a price swings. Tick the ones you’ll keep.</p>
        <div className="sell-ticks" role="group" aria-labelledby="plan-rules-head">
          {RULES.map((r) => {
            const on = rules.includes(r.id);
            return (
              <button key={r.id} type="button" role="checkbox" aria-checked={on} className={`sell-tick${on ? ' on' : ''}`} onClick={() => onToggleRule(r.id)}>
                <span className="sell-box" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <p className="sell-note">
        <Icon name="info" size={16} />
        <span>Your plan, in your words — not advice. The app never trades or sees your money; you buy in your own broker app. {demo ? 'Kept with the demo only.' : 'Saved to your account so it’s on every device you use; never shared.'}</span>
      </p>
    </>
  );
}
