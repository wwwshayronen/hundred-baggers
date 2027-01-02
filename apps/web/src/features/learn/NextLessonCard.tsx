import { href } from '../../app/router.ts';
import { LESSONS, SNOOZE_DAYS, snoozeNudge, summarize, useCourseProgress, useNudgeSnoozed } from '../../lib/course.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

/**
 * On Today: the one next lesson of "The 100-bagger course", for people who haven't finished it.
 * Hidden once the course is done, and for a few days after "Not now".
 */
export function NextLessonCard() {
  const s = summarize(useCourseProgress());
  const snoozed = useNudgeSnoozed();
  const toast = useToast();
  const next = s.next;
  if (!next || snoozed) return null;

  const n = LESSONS.indexOf(next) + 1;
  const fresh = s.done === 0;

  return (
    <section className="card rise next-lesson" aria-labelledby="next-lesson-title">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="next-lesson-icon" aria-hidden="true"><Icon name="book" size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>
            {fresh ? 'New to investing? Start here' : `Keep learning · ${s.done} of ${s.total} done`}
          </div>
          <h2 id="next-lesson-title" className="title-m" style={{ marginTop: 2 }}>{next.title}</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{next.summary}</p>
        </div>
      </div>

      {!fresh && <div className="course-bar" style={{ marginTop: 14 }} aria-hidden="true"><span style={{ width: `${(s.done / s.total) * 100}%` }} /></div>}

      <p className="faint next-lesson-meta">
        Lesson {n} of {s.total} · {next.minutes} min · one quick question
      </p>

      <div className="row" style={{ gap: 8 }}>
        <a className="btn primary" style={{ flex: 1 }} href={href({ name: 'lesson', id: next.id })}>
          {fresh ? 'Start the first lesson' : 'Continue'}
        </a>
        <button
          type="button"
          className="btn ghost"
          onClick={() => { snoozeNudge(); toast(`Hidden for ${SNOOZE_DAYS} days · the course is always in Learn, at the top`); }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
