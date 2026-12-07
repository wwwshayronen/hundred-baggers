import { useEffect, useState } from 'react';
import type { Report } from '@hb/shared';
import { answeredQuestion, answeredWhen, DIG_QUESTIONS, digOptions, pendingQuestion, storedQuestion, type DigChoice } from '../../lib/digQuestion.ts';
import { Icon } from '../../ui/Icon.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { Sheet } from '../../ui/Sheet.tsx';

/**
 * "Not sure yet — keep researching" → say what you're unsure about. Tomorrow's deep dive answers that
 * question instead of a random angle. One tap is enough: "let Claude choose" is always there.
 */
export function DigSheet({ report, open, onClose, onConfirm }: {
  report: Pick<Report, 'ticker' | 'name' | 'chapters' | 'question' | 'status' | 'decidedAt'>; open: boolean; onClose: () => void;
  onConfirm: (question: ReturnType<typeof storedQuestion>) => Promise<void>;
}) {
  const answered = answeredQuestion(report);
  // Changing a question still waiting for its answer; after an answer it's a fresh question.
  const asked = report.status === 'researching' && !answered;
  const [choice, setChoice] = useState<DigChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = pendingQuestion(report);
  useEffect(() => { if (open) setChoice(asked ? pending ?? 'any' : null); }, [open, asked, pending]);
  if (!open) return null;
  const options = digOptions(report.chapters);

  const save = async () => {
    setBusy(true);
    try { await onConfirm(storedQuestion(choice)); } finally { setBusy(false); }
  };

  return (
    <Sheet open onClose={onClose} title={asked ? 'Change your question' : answered ? 'Ask another question' : `What’s holding you back?`}>
      <div className="stack" style={{ gap: 14 }}>
        {answered && (
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>
            Claude answered <b style={{ color: 'var(--text)' }}>{DIG_QUESTIONS[answered.question].q}</b> {answeredWhen(answered.chapter.date)}. What else would help you decide? Tomorrow’s deep dive answers it.
          </p>
        )}
        {!answered && (
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>
            Tomorrow Claude researches {report.ticker} again instead of a new pick — aimed at your question. The answer appears under <b style={{ color: 'var(--text)' }}>Deep dives</b>.
          </p>
        )}
        <div className="lesson-options dig-options" role="radiogroup" aria-label={`What you want to know about ${report.ticker}`} onKeyDown={onRadioKeys}>
          {options.map((o, i) => (
            <button key={o.key} type="button" role="radio" aria-checked={choice === o.key} tabIndex={tabStop(choice, o.key, i === 0)}
              className={`lesson-option sell-option dig-option${choice === o.key ? ' on' : ''}${o.key === 'any' ? ' any' : ''}`} onClick={() => setChoice(o.key)}>
              <span className="sell-radio" aria-hidden="true" />
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{o.q}</b>
                <span className="faint">{o.hint}</span>
                {o.coveredOn && <span className="dig-covered"><Icon name="check" size={12} strokeWidth={2.4} /> Looked at on {o.coveredOn} — ask again to go deeper</span>}
              </span>
            </button>
          ))}
        </div>
        <div className="dig-footer">
          <button className="btn primary block" onClick={save} disabled={busy || !choice}>
            <Icon name="search" size={18} /> {asked ? 'Save my question' : 'Ask Claude to dig in'}
          </button>
          <p className="faint" style={{ fontSize: 12, margin: '8px 0 0', textAlign: 'center' }}>
            {choice ? 'You can change it until tomorrow’s research runs.' : 'Pick one — or let Claude choose.'}
          </p>
        </div>
      </div>
    </Sheet>
  );
}
