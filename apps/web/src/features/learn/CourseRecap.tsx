import { useId, useState } from 'react';
import { LESSONS } from '../../lib/course.ts';
import { Icon } from '../../ui/Icon.tsx';

/** The one thing to remember from every lesson, on one page — the course as a cheat sheet. */
export function CourseRecap() {
  return (
    <ol className="course-recap">
      {LESSONS.map((l, i) => (
        <li key={l.id}>
          <span className="course-recap-num" aria-hidden="true">{i + 1}</span>
          <div style={{ minWidth: 0 }}>
            <b>{l.title}</b>
            <p>{l.takeaway}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A button that opens the cheat sheet in place (used on the finished course card). */
export function CourseRecapToggle() {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className="course-recap-wrap">
      <button type="button" className="course-recap-toggle" aria-expanded={open} aria-controls={panel} onClick={() => setOpen((o) => !o)}>
        <Icon name="book" size={16} />
        <span style={{ flex: 1 }}>{open ? 'Hide the cheat sheet' : `All ${LESSONS.length} ideas on one page`}</span>
        <span className={`learn-chevron${open ? ' open' : ''}`} aria-hidden="true"><Icon name="chevron" size={16} /></span>
      </button>
      {open && <div id={panel}><CourseRecap /></div>}
    </div>
  );
}
