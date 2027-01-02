import { useEffect, useRef, useState, type RefObject } from 'react';
import { api, useResource } from '../../api/index.ts';
import { COURSE_TRAITS } from '../../lib/findTraits.ts';
import { href, leaveLink, leaveTo, useBackSteps, type Route } from '../../app/router.ts';
import { findLesson, finishLesson, LESSONS, lessonSteps, lessonToTakeAfter, summarize, useCourseProgress, type Lesson, type LessonFigure, type LessonPage, type TryPlace } from '../../lib/course.ts';
import { findTerm } from '../../lib/learn.ts';
import { Icon } from '../../ui/Icon.tsx';
import { CourseRecap } from './CourseRecap.tsx';

const toCourse = () => leaveTo({ name: 'learn' });

/** One lesson of "The 100-bagger course": a few short pages, one check question, then what to remember. */
export function LessonScreen({ id }: { id: string }) {
  const lesson = findLesson(id);
  if (!lesson) {
    return (
      <main className="screen">
        <header className="spread">
          <button className="icon-btn" onClick={toCourse} aria-label="Close lesson"><Icon name="close" /></button>
        </header>
        <section className="card stack" style={{ gap: 10 }}>
          <h1 className="title-m">We couldn’t find that lesson</h1>
          <p className="muted" style={{ fontSize: 14 }}>It may have been renamed. All the lessons are in the course.</p>
          <a className="btn" {...leaveLink({ name: 'learn' })}>Go to the course</a>
        </section>
      </main>
    );
  }
  return <LessonFlow lesson={lesson} />;
}

function LessonFlow({ lesson }: { lesson: Lesson }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [firstPick, setFirstPick] = useState<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const total = lessonSteps(lesson);
  const n = LESSONS.indexOf(lesson) + 1;
  const isCheck = step === lesson.pages.length;
  const isDone = step === total - 1;
  useBackSteps(step, setStep, { done: isDone });
  const answeredRight = picked !== null && !!lesson.check.options[picked]?.correct;

  useEffect(() => {
    if (step > 0) headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') toCourse(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pick = (i: number) => {
    if (answeredRight) return;
    setPicked(i);
    if (firstPick === null) setFirstPick(i);
  };

  const next = () => {
    if (isCheck) finishLesson(lesson.id, firstPick !== null && !!lesson.check.options[firstPick]?.correct);
    setStep((s) => Math.min(total - 1, s + 1));
  };

  const progress = useCourseProgress();
  const after = lessonToTakeAfter(lesson.id, progress);
  const courseDone = !summarize(progress).next;
  // "Try it" on today's pick: load it early so the link is exact by the time the lesson ends.
  const { data: today } = useResource('today', api.today);
  const todayId = today?.report?.id;

  return (
    <main className="screen lesson">
      <header className="lesson-top">
        <button className="icon-btn" onClick={toCourse} aria-label="Close lesson"><Icon name="close" /></button>
        <div className="lesson-progress" role="progressbar" aria-label="Lesson progress"
          aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => <span key={i} className={i <= step ? 'on' : undefined} />)}
        </div>
      </header>

      <div className="lesson-page" key={step}>
        {step < lesson.pages.length && (
          <ReadPage page={lesson.pages[step]!} eyebrow={`Lesson ${n} · ${lesson.title}`} headingRef={headingRef} />
        )}

        {isCheck && (
          <>
            <div className="eyebrow lesson-eyebrow">Quick check</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{lesson.check.prompt}</h1>
            <div className="lesson-options" role="group" aria-label="Answers">
              {lesson.check.options.map((o, i) => {
                const chosen = picked === i;
                const reveal = answeredRight && o.correct;
                const tone = chosen ? (o.correct ? 'good' : 'bad') : reveal ? 'good' : '';
                return (
                  <button key={o.text} className={`lesson-option ${tone}`} aria-pressed={chosen}
                    disabled={answeredRight && !chosen} onClick={() => pick(i)}>
                    <span className="lesson-option-mark" aria-hidden="true">
                      {tone === 'good' ? <Icon name="check" size={14} strokeWidth={2.4} /> : tone === 'bad' ? <Icon name="x" size={14} strokeWidth={2.4} /> : String.fromCharCode(65 + i)}
                    </span>
                    <span>{o.text}</span>
                  </button>
                );
              })}
            </div>
            <div aria-live="polite">
              {picked !== null && (
                <div className={`lesson-feedback ${answeredRight ? 'good' : 'bad'}`}>
                  <b>{answeredRight ? (firstPick === picked ? 'Right, first try.' : 'That’s it.') : 'Not quite.'}</b>{' '}
                  {lesson.check.options[picked]!.why}
                  {!answeredRight && <span className="lesson-feedback-retry">Try another answer.</span>}
                </div>
              )}
            </div>
          </>
        )}

        {isDone && (
          <>
            <div className="lesson-done-icon" aria-hidden="true"><Icon name="check" size={30} strokeWidth={2.4} /></div>
            <div className="eyebrow lesson-eyebrow">
              {courseDone ? `Course complete · all ${LESSONS.length} lessons done` : `Lesson ${n} of ${LESSONS.length} done`}
            </div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{lesson.title}</h1>
            <div className="lesson-takeaway">
              <div className="label-s">Remember</div>
              <p>{lesson.takeaway}</p>
            </div>
            <a className="lesson-try" href={href(tryRoute(lesson.tryIt.place, todayId))}>
              <span className="lesson-try-icon" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{lesson.tryIt.label}</b>
                <span className="muted">{lesson.tryIt.hint}</span>
              </span>
              <Icon name="chevron" size={16} />
            </a>
            {courseDone && (
              <a className="lesson-try" href={href({ name: 'find', traits: COURSE_TRAITS })}>
                <span className="lesson-try-icon" aria-hidden="true"><Icon name="search" size={18} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>Use what you learned</b>
                  <span className="muted">See which researched companies earn a lot, have room to grow and are run by owners.</span>
                </span>
                <Icon name="chevron" size={16} />
              </a>
            )}
            {courseDone && (
              <section className="lesson-recap" aria-labelledby="lesson-recap-title">
                <h2 id="lesson-recap-title" className="title-m">The whole course in {LESSONS.length} lines</h2>
                <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>It stays on the course page — come back to it before you decide on a stock.</p>
                <CourseRecap />
              </section>
            )}
          </>
        )}
      </div>

      <footer className="lesson-foot">
        {isDone ? (
          <>
            {after
              ? <a className="btn primary block" {...leaveLink({ name: 'lesson', id: after.id })}>Next lesson: {after.title}</a>
              : <a className="btn primary block" {...leaveLink({ name: 'learn' })}>Back to the course</a>}
            {after && <a className="btn ghost block" {...leaveLink({ name: 'learn' })}>Back to the course</a>}
          </>
        ) : (
          <div className="lesson-actions">
            {step > 0 && <button className="btn" onClick={() => setStep((s) => s - 1)} aria-label="Previous page"><Icon name="back" size={18} /></button>}
            <button className="btn primary block" onClick={next} disabled={isCheck && !answeredRight}>
              {isCheck ? (answeredRight ? 'Finish lesson' : 'Pick an answer') : 'Continue'}
            </button>
          </div>
        )}
      </footer>
    </main>
  );
}

/** Where a lesson's "Try it" goes. Without today's pick yet, the Today screen is the honest fallback. */
function tryRoute(place: TryPlace, todayId: string | undefined): Route {
  switch (place.screen) {
    case 'report': return todayId ? { name: 'report', id: todayId, tab: place.tab, focus: place.focus } : { name: 'today' };
    case 'simulate': return { name: 'simulate', focus: place.focus };
    default: return { name: place.screen };
  }
}

function ReadPage({ page, eyebrow, headingRef }: { page: LessonPage; eyebrow: string; headingRef: RefObject<HTMLHeadingElement | null> }) {
  const term = findTerm(page.term);
  return (
    <>
      <div className="eyebrow lesson-eyebrow">{eyebrow}</div>
      <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{page.title}</h1>
      {page.figure && <Figure f={page.figure} />}
      <p className="lesson-body">{page.body}</p>
      {page.points && (
        <ul className="intro-points">
          {page.points.map((p) => (
            <li key={p}><span className="intro-check" aria-hidden="true"><Icon name="check" size={14} strokeWidth={2.4} /></span>{p}</li>
          ))}
        </ul>
      )}
      {term && (
        <a className="lesson-term" href={href({ name: 'learn', term: term.id })}>
          <Icon name="book" size={16} />More about “{term.title}”
        </a>
      )}
    </>
  );
}

function Figure({ f }: { f: LessonFigure }) {
  return (
    <figure className="lesson-figure">
      <div className="lesson-figure-row">
        {f.items.map((it, i) => (
          <div key={it.label} className="lesson-figure-cell">
            {i > 0 && <><span className={`lesson-figure-op${(f.ops[i - 1]?.length ?? 0) > 1 ? ' word' : ''}`} aria-hidden="true">{f.ops[i - 1]}</span><span className="sr-only">{spokenOp(f.ops[i - 1])}</span></>}
            <div>
              <div className={`lesson-figure-value ${it.tone ?? ''}`}>{it.value}</div>
              <div className="lesson-figure-label">{it.label}</div>
            </div>
          </div>
        ))}
      </div>
      {f.caption && <figcaption className="faint">{f.caption}</figcaption>}
    </figure>
  );
}

const SPOKEN_OPS: Record<string, string> = { '→': 'becomes', '×': 'times', '=': 'equals', vs: 'versus', for: 'for' };
/** What a screen reader says for a symbol between two numbers in a figure. */
function spokenOp(op: string | undefined): string {
  return op ? SPOKEN_OPS[op] ?? op : '';
}
