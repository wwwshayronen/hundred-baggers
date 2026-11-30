import { useMemo } from 'react';
import type { Report } from '@hb/shared';
import { appendIdea, thesisIdeas } from '../../lib/thesis.ts';
import { Icon } from '../../ui/Icon.tsx';

/**
 * "Why I'm buying" box with one-tap reasons from the research, so a beginner
 * has a starting point instead of a blank box. They can still write their own.
 */
export function ThesisField({ id, label, report, value, onChange, autoFocus }: {
  id: string; label: string; report: Pick<Report, 'checklist' | 'mustGoRight'> | null | undefined;
  value: string; onChange: (v: string) => void; autoFocus?: boolean;
}) {
  const ideas = useMemo(() => (report ? thesisIdeas(report) : []), [report]);
  const used = (idea: string) => value.toLowerCase().includes(idea.toLowerCase());
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus}
        maxLength={2000} placeholder="In your own words: what has to be true for this to grow 100×?" />
      {ideas.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="faint" style={{ fontSize: 12 }}>Tap to add a reason from the research:</span>
          <div className="idea-chips">
            {ideas.map((idea) => (
              <button key={idea} type="button" className="chip select idea" aria-pressed={used(idea)} disabled={used(idea)}
                onClick={() => onChange(appendIdea(value, idea))}>
                <Icon name={used(idea) ? 'check' : 'plus'} size={14} strokeWidth={2.2} /> {idea}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
