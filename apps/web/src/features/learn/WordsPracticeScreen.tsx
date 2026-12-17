import { useEffect, useRef, useState, type RefObject } from 'react';
import { href, navigate } from '../../app/router.ts';
import { practiceKey } from '../../lib/practice.ts';
import { plainWord } from '../../lib/plainWords.ts';
import { readWords, saveRecall, useWords } from '../../lib/wordsLog.ts';
import { BLANK, WORDS_MIN, buildWordsRound, readyToKnow, recallVerdict, roundSize, type WordsQuestion } from '../../lib/wordsQuiz.ts';
import { Icon } from '../../ui/Icon.tsx';
import { KnowThis, Quote } from '../../ui/PlainWords.tsx';

const toLearn = () => navigate({ name: 'learn', term: 'your-words' });

/** "Do you remember?": a short round on the money words you looked up in the research. */
export function WordsPracticeScreen() {
  const [n, setN] = useState(0);
  // Built once per round from what's stored now (answers saved at the end change the next round, not this one).
  const [questions, setQuestions] = useState<WordsQuestion[]>(() => buildWordsRound(readWords()));
  const again = () => { setQuestions(buildWordsRound(readWords())); setN((x) => x + 1); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') toLearn(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (questions.length) return <Round key={n} questions={questions} onAgain={again} />;
  return <NotYet />;
}

/** Fewer than 3 words to ask about: say how to get there, and where the words come from. */
function NotYet() {
  const words = useWords();
  const learning = words.looked.filter((l) => !words.known[l.id]?.on).length;
  const more = Math.max(1, WORDS_MIN - learning);
  return (
    <main className="screen lesson">
      <header className="lesson-top">
        <button className="icon-btn" onClick={toLearn} aria-label="Close"><Icon name="close" /></button>
      </header>
      <div className="lesson-page">
        <div className="eyebrow lesson-eyebrow">Do you remember?</div>
        <h1 className="lesson-title">Open {more === 1 ? 'one more word' : `${more} more words`} first</h1>
        <p className="lesson-body">
          This round asks about money words you looked up in the research — the ones with a dotted underline. With
          fewer than {WORDS_MIN}, it would be guessing, not remembering.
        </p>
        <a className="btn primary block" href={href({ name: 'today' })}>Read today’s research</a>
      </div>
    </main>
  );
}

/** The clue, with the blank drawn as a gap rather than underscores. */
function Clue({ text }: { text: string }) {
  const parts = text.split(BLANK);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>{p}{i < parts.length - 1 && <span className="recall-blank"><span className="sr-only">blank</span></span>}</span>
      ))}
    </>
  );
}

function Round({ questions, onAgain }: { questions: WordsQuestion[]; onAgain: () => void }) {
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<(string | null)[]>(() => questions.map(() => null));
  const [done, setDone] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const q = questions[i]!;
  const picked = picks[i] ?? null;
  const total = questions.length;

  useEffect(() => {
    if (i > 0 || done) headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [i, done]);

  const pick = (id: string) => {
    if (picked !== null) return; // the first answer counts
    setPicks((p) => p.map((x, k) => (k === i ? id : x)));
  };
  const next = () => {
    if (i < total - 1) { setI(i + 1); return; }
    saveRecall(questions.map((x, k) => ({ id: x.word, right: picks[k] === x.word })));
    setDone(true);
  };

  // A–D (or 1–4) answer, Enter moves on — the same keys as Practice.
  const keys = useRef({ pick, next, q, answered: false, done });
  keys.current = { pick, next, q, answered: picked !== null, done };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (k.done || e.defaultPrevented) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const onOption = !t?.closest('a, button') || !!t.closest('.lesson-option');
      const act = practiceKey(e, k.q.options.length, k.answered, onOption);
      if (!act) return;
      e.preventDefault();
      if (act === 'next') k.next(); else k.pick(k.q.options[act.pick]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (done) return <Results questions={questions} picks={picks} onAgain={onAgain} headingRef={headingRef} />;

  const w = plainWord(q.word)!;
  const right = picked === q.word;
  const other = picked && !right ? plainWord(picked) : undefined;
  const source = q.ticker ? `${q.ticker}’s research` : 'the research';

  return (
    <main className="screen lesson practice">
      <header className="lesson-top">
        <button className="icon-btn" onClick={toLearn} aria-label="Close"><Icon name="close" /></button>
        <div className="lesson-progress" role="progressbar" aria-label="Round progress"
          aria-valuemin={1} aria-valuemax={total} aria-valuenow={i + 1} aria-valuetext={`Word ${i + 1} of ${total}`}>
          {questions.map((x, n) => <span key={x.id} className={n < i || (n === i && picked !== null) ? 'on' : undefined} />)}
        </div>
      </header>

      <div className="lesson-page" key={i}>
        <div className="eyebrow lesson-eyebrow">
          {q.missedBefore && <span className="practice-tag">You missed it last time</span>}
          Do you remember? · Words you looked up
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title practice-prompt">
          <span className="sr-only">Word {i + 1} of {total}: </span>
          {q.kind === 'sentence' ? 'Which word fills the gap?' : 'Which word means this?'}
        </h1>
        <figure className="recall-clue">
          <blockquote><Clue text={q.prompt} /></blockquote>
          {q.kind === 'sentence' && <figcaption>From {source} — where you met it</figcaption>}
        </figure>

        <div className="lesson-options" role="group" aria-label="Answers">
          {q.options.map((id, n) => {
            const o = plainWord(id)!;
            const chosen = picked === id;
            const tone = picked === null ? '' : id === q.word ? 'good' : chosen ? 'bad' : '';
            return (
              <button key={id} className={`lesson-option ${tone}`} aria-pressed={chosen} aria-keyshortcuts={`${String.fromCharCode(65 + n)} ${n + 1}`}
                disabled={picked !== null && !chosen && id !== q.word} onClick={() => pick(id)}>
                <span className="lesson-option-mark" aria-hidden="true">
                  {tone === 'good' ? <Icon name="check" size={14} strokeWidth={2.4} /> : tone === 'bad' ? <Icon name="x" size={14} strokeWidth={2.4} /> : String.fromCharCode(65 + n)}
                </span>
                <span style={{ minWidth: 0 }}>{o.label}</span>
                {tone === 'good' && !chosen && <span className="sr-only"> (the right answer)</span>}
              </button>
            );
          })}
        </div>

        <div aria-live="polite" className="stack" style={{ gap: 12 }}>
          {picked !== null && (
            <div className={`lesson-feedback ${right ? 'good' : 'bad'}`}>
              <b>{right ? 'Right.' : `Not quite — it’s “${w.label}”.`}</b>{' '}
              {q.kind === 'sentence' ? w.meaning : null}
              {other && <span className="practice-detail">“{other.label}” is something else: {(other.meaning.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? other.meaning)}</span>}
            </div>
          )}
        </div>
        {/* Outside the live region: the sentence is there to look at, not to be read out after every answer. */}
        {picked !== null && q.kind === 'meaning' && q.context && (
          <div>
            <div className="label-s" style={{ marginBottom: 6 }}>Where you met it · {source}</div>
            <Quote context={q.context} word={q.word} />
          </div>
        )}
      </div>

      <footer className="lesson-foot">
        <p className="practice-keys" aria-hidden="true">
          {picked === null ? <>Press <kbd>A</kbd>–<kbd>{String.fromCharCode(64 + q.options.length)}</kbd> to answer</> : <>Press <kbd>Enter</kbd> for {i < total - 1 ? 'the next word' : 'how you did'}</>}
        </p>
        <button className="btn primary block" onClick={next} disabled={picked === null}>
          {picked === null ? 'Pick a word' : i < total - 1 ? 'Next word' : 'See how you did'}
        </button>
      </footer>
    </main>
  );
}

function Results({ questions, picks, onAgain, headingRef }: {
  questions: WordsQuestion[]; picks: (string | null)[]; onAgain: () => void; headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const words = useWords();
  // Words ready for "I know this word" are worked out once, so a row doesn't vanish the moment you tap it.
  const [ready] = useState(() => new Set(readyToKnow(readWords(), questions.map((q) => q.word))));
  const results = questions.map((q, n) => picks[n] === q.word);
  const right = results.filter(Boolean).length;
  const v = recallVerdict(right, questions.length);
  const canAgain = roundSize(words) > 0;
  return (
    <main className="screen lesson practice">
      <header className="lesson-top">
        <button className="icon-btn" onClick={toLearn} aria-label="Close"><Icon name="close" /></button>
      </header>
      <div className="lesson-page">
        <div className="practice-score" aria-hidden="true"><b>{right}</b>/{questions.length}</div>
        <div className="eyebrow lesson-eyebrow">Do you remember? · round done<span className="sr-only"> · {right} of {questions.length} remembered</span></div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{v.title}</h1>
        <p className="lesson-body">{v.body}</p>

        <section aria-labelledby="recall-review">
          <h2 id="recall-review" className="title-m">Your words</h2>
          <ol className="practice-review recall-review">
            {questions.map((q, n) => {
              const w = plainWord(q.word)!;
              return (
                <li key={q.id} className={`recall-row ${results[n] ? 'good' : 'bad'}`}>
                  <span className="practice-row-mark" aria-hidden="true">
                    <Icon name={results[n] ? 'check' : 'x'} size={14} strokeWidth={2.4} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span className="sr-only">{results[n] ? 'Remembered: ' : 'Missed: '}</span>
                    <b>{w.label}</b>
                    <span className="muted">{w.meaning}</span>
                    {ready.has(q.word) && (
                      <div className="recall-know">
                        <span className="faint">Right {words.recall?.[q.word]?.streak ?? 2} times in a row.</span>
                        <KnowThis id={q.word} label={w.label} known={!!words.known[q.word]?.on} compact />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
      <footer className="lesson-foot">
        {canAgain && <button className="btn primary block" onClick={onAgain}>Another round</button>}
        <button className={`btn ${canAgain ? 'ghost ' : 'primary '}block`} onClick={toLearn}>Back to your words</button>
      </footer>
    </main>
  );
}
