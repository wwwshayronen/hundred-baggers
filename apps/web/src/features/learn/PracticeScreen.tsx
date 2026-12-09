import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Report } from '@hb/shared';
import { api } from '../../api/index.ts';
import { href, navigate } from '../../app/router.ts';
import { findTerm } from '../../lib/learn.ts';
import { buildRound, MIN_ROUND, readPractice, recordRound, roundVerdict, type PracticeQuestion } from '../../lib/practice.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Benchmark } from '../report/Benchmark.tsx';

const toLearn = () => navigate({ name: 'learn' });

type Load =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; questions: PracticeQuestion[] };

/** The newest reports with full research (up to 8). A report that fails to load is just left out. */
async function loadReports(): Promise<Report[]> {
  const list = await api.reports();
  const ids = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map((r) => r.id);
  const got = await Promise.allSettled(ids.map((id) => api.report(id)));
  return got.flatMap((g) => (g.status === 'fulfilled' ? [g.value] : []));
}

/** "Practice with real research": a round of 5 quick questions built from the reports Claude wrote for you. */
export function PracticeScreen() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoad({ state: 'loading' });
    loadReports()
      .then((reports) => alive && setLoad({ state: 'ready', questions: buildRound(reports, { recent: readPractice().recent }) }))
      .catch(() => alive && setLoad({ state: 'error' }));
    return () => { alive = false; };
  }, [round]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') toLearn(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const again = useCallback(() => setRound((r) => r + 1), []);

  if (load.state === 'ready' && load.questions.length >= MIN_ROUND) {
    return <Round key={round} questions={load.questions} onAgain={again} />;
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
            <button className="btn primary" onClick={again}>Try again</button>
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

function Round({ questions, onAgain }: { questions: PracticeQuestion[]; onAgain: () => void }) {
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
    recordRound(questions, results);
    setDone(true);
  };

  if (done) return <Results questions={questions} results={results} onAgain={onAgain} headingRef={headingRef} />;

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
        <div className="eyebrow lesson-eyebrow">{q.eyebrow}</div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title practice-prompt">{q.prompt}</h1>
        <div className={`lesson-options${q.kind === 'grade' ? ' practice-grades' : ''}`} role="group" aria-label="Answers">
          {q.options.map((o, n) => {
            const chosen = picked === n;
            const tone = picked === null ? '' : o.correct ? 'good' : chosen ? 'bad' : '';
            return (
              <button key={o.text} className={`lesson-option ${tone}`} aria-pressed={chosen}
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

        <div aria-live="polite" className="stack" style={{ gap: 12 }}>
          {picked !== null && (
            <div className={`lesson-feedback ${right ? 'good' : 'bad'}`}>
              <b>{right ? 'Right.' : `Not quite — it’s ${answer.text}.`}</b>{' '}
              {q.kind === 'grade' ? q.detail ?? '' : q.rule}
            </div>
          )}
          {picked !== null && q.kind === 'grade' && q.metric && (
            <div className="practice-bench"><Benchmark metric={q.metric} ticker={q.see.ticker} /></div>
          )}
          {picked !== null && q.kind !== 'grade' && term && (
            <a className="lesson-term" href={href({ name: 'learn', term: term.id })}>
              <Icon name="book" size={16} />More about “{term.title}”
            </a>
          )}
        </div>
      </div>

      <footer className="lesson-foot">
        <button className="btn primary block" onClick={next} disabled={picked === null}>
          {picked === null ? 'Pick an answer' : i < total - 1 ? 'Next question' : 'See how you did'}
        </button>
      </footer>
    </main>
  );
}

function Results({ questions, results, onAgain, headingRef }: {
  questions: PracticeQuestion[]; results: boolean[]; onAgain: () => void; headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const right = results.filter(Boolean).length;
  const v = roundVerdict(right, questions.length);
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
        <button className="btn primary block" onClick={onAgain}>Practice again</button>
        <a className="btn ghost block" href={href({ name: 'learn' })}>Back to Learn</a>
      </footer>
    </main>
  );
}
