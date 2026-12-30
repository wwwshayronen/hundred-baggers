import { useMemo, useRef, useState } from 'react';
import type { BuyAnswer, BuyAnswers, Report } from '@hb/shared';
import { href } from '../../app/router.ts';
import { nextQuestion, preBuyChecks, preBuySummary, type PreBuyId } from '../../lib/preBuy.ts';
import { Icon } from '../../ui/Icon.tsx';

/**
 * "Before you add" — three honest questions in the Add sheet, one open at a time with what the research says about it.
 * An answer folds it to one line and opens the next; "not sure" leaves the way to find out. Optional: never blocks adding.
 */
export function PreBuyCheck({ report, answers, onAnswer, onLeave }: {
  report: Report; answers: BuyAnswers; onAnswer: (id: PreBuyId, a: BuyAnswer) => void;
  /** A link out of the sheet was followed. */
  onLeave: () => void;
}) {
  const checks = useMemo(() => preBuyChecks(report), [report]);
  /** An answered question you opened again, to change it. */
  const [reopened, setReopened] = useState<PreBuyId | null>(null);
  const openId = reopened ?? nextQuestion(answers);
  const listRef = useRef<HTMLUListElement>(null);
  const summary = preBuySummary(answers);
  const given = checks.filter((c) => answers[c.id]).length;

  // The buttons you tapped are gone: go to the question that opened, or to the summary after the last one.
  const land = () => requestAnimationFrame(() => {
    const to = listRef.current?.querySelector<HTMLElement>('.prebuy-q') ?? listRef.current?.parentElement?.querySelector<HTMLElement>('.prebuy-summary');
    // Only as far as needed: focus alone would jump it to the middle.
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ block: 'nearest' });
  });
  const answer = (id: PreBuyId, a: BuyAnswer) => { onAnswer(id, a); setReopened(null); land(); };

  return (
    <section className="prebuy" aria-labelledby="prebuy-head">
      <div className="spread" style={{ alignItems: 'baseline' }}>
        <h3 id="prebuy-head" className="title-s">Before you add</h3>
        <span className="faint num" style={{ fontSize: 12 }}>{given} of {checks.length} answered</span>
      </div>
      <ul className="prebuy-list" ref={listRef}>
        {checks.map((c) => {
          const a = answers[c.id];
          if (c.id === openId) {
            return (
              <li key={c.id} className="prebuy-item open">
                <h4 className="prebuy-q" tabIndex={-1}>{c.question}</h4>
                <p className="prebuy-detail">{c.detail}</p>
                {c.points.map((p) => (
                  <div key={p.label} className="prebuy-points">
                    <span className="prebuy-label">{p.label}</span>
                    <ul>{p.items.map((t) => <li key={t}>{t}</li>)}</ul>
                  </div>
                ))}
                <div className="prebuy-answers" role="group" aria-label={c.question}>
                  <button type="button" className="btn" aria-pressed={a ? a === 'yes' : undefined} onClick={() => answer(c.id, 'yes')}>Yes</button>
                  <button type="button" className="btn" aria-pressed={a ? a === 'unsure' : undefined} onClick={() => answer(c.id, 'unsure')}>{c.unsure}</button>
                </div>
              </li>
            );
          }
          return (
            <li key={c.id} className={`prebuy-item${a ? ` is-${a}` : ''}`}>
              <button type="button" className="prebuy-row" onClick={() => { setReopened(c.id); land(); }}
                aria-label={a ? `${c.question} You said: ${a === 'yes' ? 'yes' : c.unsure.toLowerCase()}. Change` : c.question}>
                <span className="prebuy-mark" aria-hidden="true">{a && <Icon name={a === 'yes' ? 'check' : 'question'} size={14} strokeWidth={2.4} />}</span>
                <span className="prebuy-short">{a ? c.short : c.question}</span>
                {a && <span className="prebuy-said" aria-hidden="true">{a === 'yes' ? 'Yes' : c.unsure}</span>}
              </button>
              {a === 'unsure' && <FindOut id={c.id} report={report} onLeave={onLeave} />}
            </li>
          );
        })}
      </ul>
      <p className={`prebuy-summary ${summary.tone}`} role="status" tabIndex={-1}>{summary.text}</p>
    </section>
  );
}

/** Under a "not sure": the shortest way to find out. */
function FindOut({ id, report, onLeave }: { id: PreBuyId; report: Report; onLeave: () => void }) {
  if (id === 'explain') return <p className="prebuy-find"><b>In one line:</b> {report.oneLiner}</p>;
  const link = id === 'risks'
    ? { to: href({ name: 'report', id: report.id, tab: 'risks' }), label: 'Read all the risks' }
    : { to: href({ name: 'learn', term: 'drawdown' }), label: 'What a 50% drop feels like' };
  return <a className="prebuy-find link" href={link.to} onClick={onLeave}>{link.label} <Icon name="chevron" size={14} /></a>;
}
