import { href } from '../../app/router.ts';
import { ROUND_SIZE, skillName, usePractice, weakSkills } from '../../lib/practice.ts';
import { Icon } from '../../ui/Icon.tsx';

/** "Practice with real research" on Learn: what it is, how the last round went, one action. */
export function PracticeCard() {
  const p = usePractice();
  const last = p.last;
  const weak = weakSkills(p.skills).slice(0, 2);
  return (
    <section className="card stack practice-card" style={{ gap: 12 }} aria-labelledby="practice-title">
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="practice-card-icon" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>Practice</div>
          <h2 id="practice-title" className="title-m" style={{ marginTop: 2 }}>Read real research</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
            {ROUND_SIZE} quick questions on the companies Claude researched for you: is this number strong, which of
            two looks better, does it pass the checklist, how the two engines work, what could go wrong.
          </p>
        </div>
      </div>
      <p className="faint practice-card-meta">
        {last
          ? `Last round: ${last.right} of ${last.total} right · ${p.rounds} round${p.rounds === 1 ? '' : 's'} so far`
          : 'About 2 min · nothing is graded but you'}
      </p>
      {weak.length > 0 && (
        <p className="practice-card-focus">Next round leans on <b>{weak.map(skillName).join(' and ')}</b> — the ones you’ve missed most.</p>
      )}
      <a className={`btn ${last ? '' : 'primary '}block`} href={href({ name: 'practice' })}>
        {last ? 'Practice again' : 'Start a round'}
      </a>
    </section>
  );
}
