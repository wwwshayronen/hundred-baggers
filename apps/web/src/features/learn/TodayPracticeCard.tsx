import type { Report } from '@hb/shared';
import { useMemo } from 'react';
import { href } from '../../app/router.ts';
import { leadQuestions, skillName, usePractice, skipTodayPractice } from '../../lib/practice.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

/**
 * On Today, for people who've finished the course (or practised before): a short round that opens with today's
 * pick — so reading the day's research becomes practice. Shown once per pick; `NextStepCard` decides when.
 */
export function TodayPracticeCard({ report }: { report: Report }) {
  const toast = useToast();
  const progress = usePractice();
  // Exactly what the round will open with (same pick + same progress → same questions).
  const skills = useMemo(
    () => leadQuestions(report, { recent: progress.recent, skills: progress.skills }).map((q) => skillName(q.skill)),
    [report, progress],
  );
  return (
    <section className="card rise next-lesson" aria-labelledby="today-practice-title">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="next-lesson-icon" aria-hidden="true"><Icon name="sparkle" size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>Practice · today’s pick</div>
          <h2 id="today-practice-title" className="title-m" style={{ marginTop: 2 }}>Can you read {report.ticker}’s numbers?</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>
            A few quick questions on today’s research — then see if you read it the way the research does.
          </p>
        </div>
      </div>
      {skills.length > 0 && (
        <div className="today-practice-asks">
          <span className="faint" id="today-practice-asks">It asks about</span>
          <ul className="today-practice-skills" aria-labelledby="today-practice-asks">
            {skills.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
      )}
      <p className="faint next-lesson-meta">About 2 min · nothing is graded but you</p>
      <div className="row" style={{ gap: 8 }}>
        <a className="btn primary" style={{ flex: 1 }} href={href({ name: 'practice', lead: report.id })}>Practice on {report.ticker}</a>
        <button
          type="button"
          className="btn ghost"
          onClick={() => { skipTodayPractice(report.id); toast('Hidden for today · practice is always in Learn'); }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
