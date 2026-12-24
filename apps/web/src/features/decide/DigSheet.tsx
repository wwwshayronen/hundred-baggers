import { Fragment, useEffect, useState } from 'react';
import type { Report } from '@hb/shared';
import { answeredQuestion, answeredWhen, digOptions, questionText, pendingQuestion, storedQuestion, type DigChoice } from '../../lib/digQuestion.ts';
import { pauseTerms, type Others } from '../../lib/digPause.ts';
import { Icon } from '../../ui/Icon.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { Sheet } from '../../ui/Sheet.tsx';

/**
 * "Not sure yet — keep researching" → say what you're unsure about. The next deep dive answers that
 * question instead of a random angle, and it says up front how long this lasts: until you decide. One tap is enough: "let Claude choose" is always there.
 */
export function DigSheet({ report, others, open, onClose, onConfirm }: {
  report: Pick<Report, 'ticker' | 'name' | 'chapters' | 'question' | 'status' | 'decidedAt' | 'mustGoRight'>; open: boolean; onClose: () => void;
  /** Other stocks you're still researching: they keep new picks paused too. */
  others: Others;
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
  const options = digOptions(report.chapters, report.mustGoRight);
  // Headings only when there are questions about this company's own plan to tell apart from the general ones.
  const grouped = options.some((o) => o.group === 'company');

  const save = async () => {
    setBusy(true);
    try { await onConfirm(storedQuestion(choice)); } finally { setBusy(false); }
  };

  return (
    <Sheet open onClose={onClose} title={asked ? 'Change your question' : answered ? 'Ask another question' : `What’s holding you back?`}>
      <div className="stack" style={{ gap: 14 }}>
        {answered && (
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>
            Claude answered <b style={{ color: 'var(--text)' }}>{questionText(answered.question, report.mustGoRight)}</b> {answeredWhen(answered.chapter.date)}. What else would help you decide? The next deep dive answers it.
          </p>
        )}
        {!answered && (
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>
            The next deep dive on {report.ticker} answers your question. You’ll see it on Today.
          </p>
        )}
        {/* Said before you ask, not discovered a week later. Once it's running, Your call says it. */}
        {report.status !== 'researching' && (
          <div className="dig-pause">
            <Icon name="pause" size={18} />
            <p><b>New picks pause until you decide</b> {pauseTerms(report.ticker, others)}</p>
          </div>
        )}
        <div className="lesson-options dig-options" role="radiogroup" aria-label={`What you want to know about ${report.ticker}`} onKeyDown={onRadioKeys}>
          {options.map((o, i) => (
            <Fragment key={o.key}>
            {grouped && o.group !== options[i - 1]?.group && o.group !== 'any' && (
              <p className="dig-group" id={o.group === 'company' ? 'dig-plan-head' : undefined}>
                {o.group === 'company'
                  ? <><b>{report.ticker}’s plan</b> <span className="faint">What the research says must go right — Claude checks each against the latest results</span></>
                  : <b>Any company</b>}
              </p>
            )}
            <button type="button" role="radio" aria-checked={choice === o.key} aria-describedby={o.group === 'company' ? 'dig-plan-head' : undefined} tabIndex={tabStop(choice, o.key, i === 0)}
              className={`lesson-option sell-option dig-option${choice === o.key ? ' on' : ''}${o.key === 'any' ? ' any' : ''}`} onClick={() => setChoice(o.key)}>
              <span className="sell-radio" aria-hidden="true" />
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{o.q}</b>
                {/* The plan's questions share one hint, said once in their heading. */}
                {o.group !== 'company' && <span className="faint">{o.hint}</span>}
                {o.coveredOn && <span className="dig-covered"><Icon name="check" size={12} strokeWidth={2.4} /> {o.group === 'company' ? `Checked on ${o.coveredOn} — ask again for an update` : `Looked at on ${o.coveredOn} — ask again to go deeper`}</span>}
              </span>
            </button>
            </Fragment>
          ))}
        </div>
        <div className="dig-footer">
          <button className="btn primary block" onClick={save} disabled={busy || !choice}>
            <Icon name="search" size={18} /> {asked ? 'Save my question' : 'Ask Claude to dig in'}
          </button>
          <p className="faint" style={{ fontSize: 12, margin: '8px 0 0', textAlign: 'center' }}>
            {!choice ? 'Pick one — or let Claude choose.' : asked ? 'You can change it until the next research runs.' : 'You can stop any time: just make your call.'}
          </p>
        </div>
      </div>
    </Sheet>
  );
}
