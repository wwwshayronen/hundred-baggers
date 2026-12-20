import { href } from '../../app/router.ts';
import { COURSE_TRAITS } from '../../lib/findTraits.ts';
import { LESSONS, summarize, useCourseProgress } from '../../lib/course.ts';
import { Icon } from '../../ui/Icon.tsx';
import { CourseRecapToggle } from './CourseRecap.tsx';

/** "The 100-bagger course": progress and the list of lessons, at the top of Investing words. */
export function CourseCard() {
  const progress = useCourseProgress();
  const s = summarize(progress);
  const finished = !s.next;

  return (
    <section className="card hero stack course" style={{ gap: 14 }} aria-labelledby="course-title">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>{s.done === 0 ? 'Start here' : finished ? 'Course complete' : 'Keep going'}</div>
          <h2 id="course-title" className="title-l" style={{ marginTop: 2 }}>The 100-bagger course</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
            {finished
              ? 'You’ve done every lesson. Retake any of them whenever you like.'
              : `${s.total} short lessons, each with one quick question. About ${s.minutesLeft} min${s.done ? ' left' : ' in all'}.`}
          </p>
        </div>
        <span className="course-count"><span aria-hidden="true">{s.done}/{s.total}</span><span className="sr-only">{s.done} of {s.total} lessons done</span></span>
      </div>
      <div className="course-bar" aria-hidden="true"><span style={{ width: `${(s.done / s.total) * 100}%` }} /></div>

      <ol className="course-list">
        {LESSONS.map((l, i) => {
          const state = s.states[l.id];
          return (
            <li key={l.id}>
              <a className={`course-lesson ${state}`} href={href({ name: 'lesson', id: l.id })}>
                <span className="course-num" aria-hidden="true">
                  {state === 'done' ? <Icon name="check" size={14} strokeWidth={2.4} /> : i + 1}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  {state === 'done' && <span className="sr-only">Done: </span>}<b>{l.title}</b>
                  <span className="faint">{l.summary}</span>
                </span>
                {state === 'next'
                  ? <span className="chip good">{s.done === 0 ? 'Start' : 'Next'}</span>
                  : <span className="course-meta">{state === 'done' ? 'Review' : `${l.minutes} min`}</span>}
              </a>
            </li>
          );
        })}
      </ol>
      {finished && <CourseRecapToggle />}
      {finished && (
        <a className="lesson-try" href={href({ name: 'find', traits: COURSE_TRAITS })}>
          <span className="lesson-try-icon" aria-hidden="true"><Icon name="search" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>Use what you learned</b>
            <span className="muted">Find the companies with the course’s three traits.</span>
          </span>
          <Icon name="chevron" size={16} />
        </a>
      )}
    </section>
  );
}
