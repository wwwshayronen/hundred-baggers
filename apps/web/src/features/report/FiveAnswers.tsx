import type { Section } from '@hb/shared';
import { fiveAnswers } from '../../lib/fiveAnswers.ts';
import { GradeChip } from '../../ui/GradeChip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { spotlight } from '../../ui/spotlight.ts';

/** The answer first: which question is weakest and why, then all five, each a tap away from its numbers. */
export function FiveAnswers({ sections }: { sections: Section[] }) {
  const sum = fiveAnswers(sections);
  if (!sum) return null;
  // The reason shows for what the headline names; with three or more "okay" ones it would bury the list.
  const explain = sum.tone === 'bad' || sum.weakest.length <= 2 ? sum.weakest : [];
  return (
    <section className="card rise answers" aria-labelledby="answers-title" data-spot="answers">
      <h2 className="title-m" id="answers-title">{sum.headline}</h2>
      <p className="muted answers-tally">{sum.tally}</p>
      <ul className="answers-list">
        {sections.map((s) => (
          <li key={s.id}>
            <button className="answers-row" onClick={() => spotlight([`section-${s.id}`])}>
              <span className="answers-text">
                <span className="answers-q">{s.title}</span>
                {explain.includes(s.id) && <span className="answers-why">{s.verdict}</span>}
              </span>
              <GradeChip grade={s.grade} />
              <Icon name="chevron" size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
