import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Report } from '@hb/shared';
import { api } from '../../api/index.ts';
import { href, navigate } from '../../app/router.ts';
import { findTerm } from '../../lib/learn.ts';
import { buildRound, isAbout, MIN_ROUND, practiceKey, readPractice, recordRound, rightAnswerLine, roundVerdict, skillName, yourAnswerLine, type PracticeQuestion } from '../../lib/practice.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Benchmark } from '../report/Benchmark.tsx';

/** Where ✕ / Esc go: back to Today for a "today's pick" round, otherwise Learn. */
let closeTo: 'today' | 'learn' = 'learn';
const toLearn = () => navigate({ name: closeTo });

type Load =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; questions: PracticeQuestion[]; lead?: string };

/** The newest reports with full research (up to 8, plus `lead` if it's older). A report that fails to load is left out. */
async function loadReports(lead?: string): Promise<Report[]> {
  const list = await api.reports();
  const ids = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map((r) => r.id);
  if (lead && !ids.includes(lead)) ids.unshift(lead);
  const got = await Promise.allSettled(ids.map((id) => api.report(id)));
  return got.flatMap((g) => (g.status === 'fulfilled' ? [g.value] : []));
}

/** "Practice with real research": a round of 5 quick questions built from the reports Claude wrote for you. */
export function PracticeScreen({ lead }: { lead?: string }) {
  closeTo = lead ? 'today' : 'learn';
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  // `focus`: "Practice your misses" — the skills missed in the round just played.
  const [round, setRound] = useState<{ n: number; focus: string[] }>({ n: 0, focus: [] });

  useEffect(() => {
    let alive = true;
    setLoad({ state: 'loading' });
    // Only the first round opens with today's pick; "Practice again" / "what you missed" are ordinary rounds.
    const opening = round.n === 0 ? lead : undefined;
    loadReports(lead)
      .then((reports) => {
        const p = readPractice();
        const questions = buildRound(reports, { recent: p.recent, skills: p.skills, focus: round.focus, lead: opening });
        if (alive) setLoad({ state: 'ready', questions, lead: opening && questions.some((q) => isAbout(q, opening)) ? opening : undefined });
      })
      .catch(() => alive && setLoad({ state: 'error' }));
    return () => { alive = false; };
  }, [round, lead]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') toLearn(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const again = useCallback((focus: string[] = []) => setRound((r) => ({ n: r.n + 1, focus })), []);

  if (load.state === 'ready' && load.questions.length >= MIN_ROUND) {
    return <Round key={round.n} questions={load.questions} onAgain={again} focus={round.focus} lead={load.lead} />;
  }
  return (
    <main className="screen lesson">
      <header className="lesson-top">
        <button className="icon-btn" onClick={toLearn} aria-label="Close practice"><Icon name="close" /></button>
      </header>
      <div className="lesson-page">
        {load.state === 'loading' && (
          <div aria-busy="true" aria-label="Building your round" className="stack" style={{ gap: 14 }}>
            <div className="skeleton" style={{ height: 18, width: '40%' }} />
            <div className="skeleton" style={{ height: 64 }} />
            <div className="skeleton" style={{ height: 56 }} />
            <div className="skeleton" style={{ height: 56 }} />
            <div className="skeleton" style={{ height: 56 }} />
          </div>
        )}
        {load.state === 'error' && (
          <>
            <div className="eyebrow lesson-eyebrow">Practice</div>
            <h1 className="lesson-title">We couldn’t load the research</h1>
            <p className="lesson-body">Practice uses the reports Claude wrote for you. Check your connection and try again.</p>
            <button className="btn primary" onClick={() => again(round.focus)}>Try again</button>
          </>
        )}
        {load.state === 'ready' && (
          <>
            <div className="eyebrow lesson-eyebrow">Practice</div>
            <h1 className="lesson-title">Not enough research yet</h1>
            <p className="lesson-body">
              Practice asks about the numbers in the companies Claude researched for you. Come back after the next pick
              arrives at 9:00 — in the meantime, the course teaches the same ideas.
            </p>
            <a className="btn primary" href={href({ name: 'learn' })}>Go to the course</a>
          </>
        )}
      </div>
    </main>
  );
}

/** Short answers sit side by side (Strong / Okay / Weak, Passes / Doesn't pass, About ×4 …). */
const SIDE_BY_SIDE = (q: PracticeQuestion) => q.kind === 'grade' || q.kind === 'check' || q.skill === 'compound';

function Round({ questions, onAgain, focus, lead }: { questions: PracticeQuestion[]; onAgain: (focus?: string[]) => void; focus: string[]; lead?: string }) {
  const misses = focus.length > 0;
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<(number | null)[]>(() => questions.map(() => null));
  const [done, setDone] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const q = questions[i]!;
  const picked = picks[i] ?? null;
  const total = questions.length;
  const results = questions.map((x, n) => picks[n] !== null && !!x.options[picks[n]!]?.correct);

  useEffect(() => {
    if (i > 0 || done) headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [i, done]);

  const pick = (n: number) => {
    if (picked !== null) return; // the first answer counts
    setPicks((p) => p.map((x, k) => (k === i ? n : x)));
  };
  const next = () => {
    if (i < total - 1) { setI(i + 1); return; }
    recordRound(questions, results, Date.now(), lead);
    setDone(true);
  };

  // A/B/C (or 1/2/3) answers, Enter moves on — links and other buttons keep their own keys.
  const keys = useRef({ pick, next, options: q.options.length, answered: picked !== null, done });
  keys.current = { pick, next, options: q.options.length, answered: picked !== null, done };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (k.done || e.defaultPrevented) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const onOption = !t?.closest('a, button') || !!t.closest('.lesson-option');
      const act = practiceKey(e, k.options, k.answered, onOption);
      if (!act) return;
      e.preventDefault();
      if (act === 'next') k.next(); else k.pick(act.pick);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (done) return <Results questions={questions} results={results} picks={picks} onAgain={onAgain} headingRef={headingRef} misses={misses} lead={lead} />;

  const right = picked !== null && !!q.options[picked]?.correct;
  const answer = q.options.find((o) => o.correct)!;
  const term = findTerm(q.term);

  return (
    <main className="screen lesson practice">
      <header className="lesson-top">
        <button className="icon-btn" onClick={toLearn} aria-label="Close practice"><Icon name="close" /></button>
        <div className="lesson-progress" role="progressbar" aria-label="Practice progress"
          aria-valuemin={1} aria-valuemax={total} aria-valuenow={i + 1} aria-valuetext={`Question ${i + 1} of ${total}`}>
          {questions.map((x, n) => <span key={x.id} className={n < i || (n === i && picked !== null) ? 'on' : undefined} />)}
        </div>
      </header>

      <div className="lesson-page" key={i}>
        <div className="eyebrow lesson-eyebrow">{focus.includes(q.skill) ? <span className="practice-tag">A skill you missed</span> : lead && isAbout(q, lead) ? <span className="practice-tag">Today’s pick</span> : null}{q.eyebrow}</div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title practice-prompt"><span className="sr-only">Question {i + 1} of {total}: </span>{q.prompt}</h1>
        <div className={`lesson-options${SIDE_BY_SIDE(q) ? ' practice-grades' : ''}`} role="group" aria-label="Answers">
          {q.options.map((o, n) => {
            const chosen = picked === n;
            const tone = picked === null ? '' : o.correct ? 'good' : chosen ? 'bad' : '';
            return (
              <button key={o.text} className={`lesson-option ${tone}`} aria-pressed={chosen} aria-keyshortcuts={`${String.fromCharCode(65 + n)} ${n + 1}`}
                disabled={picked !== null && !chosen && !o.correct} onClick={() => pick(n)}>
                <span className="lesson-option-mark" aria-hidden="true">
                  {tone === 'good' ? <Icon name="check" size={14} strokeWidth={2.4} /> : tone === 'bad' ? <Icon name="x" size={14} strokeWidth={2.4} /> : String.fromCharCode(65 + n)}
                </span>
                <span style={{ minWidth: 0 }}>
                  {o.text}
                  {o.sub && <span className="practice-sub">{o.sub}</span>}
                </span>
                {tone === 'good' && picked !== null && !chosen && <span className="sr-only"> (the right answer)</span>}
              </button>
            );
          })}
        </div>
        {q.money?.early && <p className="money-line practice-money">{q.money.line}</p>}

        <div aria-live="polite" className="stack" style={{ gap: 12 }}>
          {picked !== null && (
            <div className={`lesson-feedback ${right ? 'good' : 'bad'}`}>
              <b>{right ? 'Right.' : `Not quite — ${q.answerLine ?? rightAnswerLine(answer.text)}.`}</b>{' '}
              {q.kind === 'grade' ? q.detail ?? '' : q.rule}
              {q.kind !== 'grade' && q.detail && <span className="practice-detail">{q.kind === 'check' ? `The research: ${q.detail}` : q.detail}</span>}
              {q.money && !q.money.early && <span className="practice-detail practice-money">{q.money.line}</span>}
            </div>
          )}
        </div>
        {/* Outside the live region: the ruler is there to look at, not to be read out after every answer. */}
        {picked !== null && q.metric && (
          <div className="practice-bench"><Benchmark metric={q.metric} ticker={q.see.ticker} /></div>
        )}
        {picked !== null && q.kind !== 'grade' && term && (
          <a className="lesson-term" href={href({ name: 'learn', term: term.id })}>
            <Icon name="book" size={16} />More about “{term.title}”
          </a>
        )}
      </div>

      <footer className="lesson-foot">
        <p className="practice-keys" aria-hidden="true">
          {picked === null ? <>Press <kbd>A</kbd>–<kbd>{String.fromCharCode(64 + q.options.length)}</kbd> to answer</> : <>Press <kbd>Enter</kbd> for {i < total - 1 ? 'the next question' : 'your results'}</>}
        </p>
        <button className="btn primary block" onClick={next} disabled={picked === null}>
          {picked === null ? 'Pick an answer' : i < total - 1 ? 'Next question' : 'See how you did'}
        </button>
      </footer>
    </main>
  );
}

function Results({ questions, results, picks, onAgain, headingRef, misses, lead }: {
  questions: PracticeQuestion[]; results: boolean[]; picks: (number | null)[]; onAgain: (focus?: string[]) => void;
  headingRef: RefObject<HTMLHeadingElement | null>; misses: boolean; lead?: string;
}) {
  const onPick = lead ? questions.filter((q) => isAbout(q, lead)) : [];
  const pickRight = onPick.filter((q) => results[questions.indexOf(q)]).length;
  const pickTicker = questions.find((q) => q.see.reportId === lead)?.see.ticker;
  const right = results.filter(Boolean).length;
  const v = roundVerdict(right, questions.length);
  const missed = [...new Set(questions.filter((_, n) => !results[n]).map((q) => q.skill))];
  return (
    <main className="screen lesson practice">
      <header className="lesson-top">
        <button className="icon-btn" onClick={toLearn} aria-label="Close practice"><Icon name="close" /></button>
      </header>
      <div className="lesson-page">
        <div className="practice-score" aria-hidden="true"><b>{right}</b>/{questions.length}</div>
        <div className="eyebrow lesson-eyebrow">Practice · round done<span className="sr-only"> · {right} of {questions.length} right</span></div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{v.title}</h1>
        <p className="lesson-body">{v.body}</p>
        {lead && pickTicker && onPick.length > 0 && (
          <a className="practice-pick" href={href({ name: 'report', id: lead })}>
            <span style={{ flex: 1, minWidth: 0 }}>
              On today’s pick, {pickTicker}: <b>{pickRight} of {onPick.length} right</b>
              <span className="muted">Read {pickTicker}’s full research</span>
            </span>
            <Icon name="chevron" size={16} />
          </a>
        )}
        {missed.length > 0 && (
          <p className="practice-next">
            <Icon name="sparkle" size={16} />
            <span>
              {misses ? 'Still shaky' : 'To practice'}: <b>{missed.slice(0, 3).map(skillName).join(', ')}</b>
              {missed.length > 3 ? ` and ${missed.length - 3} more` : ''}. Your next rounds lean on {missed.length === 1 ? 'it' : 'these'} until {missed.length === 1 ? 'it sticks' : 'they stick'}.
            </span>
          </p>
        )}

        <section aria-labelledby="practice-review">
          <h2 id="practice-review" className="title-m">What each one taught</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>Tap one to see it in the research.</p>
          <ol className="practice-review">
            {questions.map((q, n) => (
              <li key={q.id}>
                <a className={`practice-row ${results[n] ? 'good' : 'bad'}`}
                  href={href({ name: 'report', id: q.see.reportId, tab: q.see.tab, focus: q.see.focus })}>
                  <span className="practice-row-mark" aria-hidden="true">
                    <Icon name={results[n] ? 'check' : 'x'} size={14} strokeWidth={2.4} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="sr-only">{results[n] ? 'Right: ' : 'Missed: '}</span>
                    <b>{q.recap}</b>
                    {!results[n] && yourAnswerLine(q, picks[n] ?? null) && <span className="practice-said">{yourAnswerLine(q, picks[n] ?? null)}</span>}
                    {!results[n] && <span className="muted">{q.rule}</span>}
                  </span>
                  <Icon name="chevron" size={16} />
                </a>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <footer className="lesson-foot">
        {missed.length > 0 ? (
          <>
            <button className="btn primary block" onClick={() => onAgain(missed)}>
              Practice what you missed
            </button>
            <button className="btn ghost block" onClick={() => onAgain()}>New round</button>
          </>
        ) : (
          <>
            <button className="btn primary block" onClick={() => onAgain()}>Practice again</button>
            <a className="btn ghost block" href={href({ name: lead ? 'today' : 'learn' })}>{lead ? 'Back to Today' : 'Back to Learn'}</a>
          </>
        )}
      </footer>
    </main>
  );
}
