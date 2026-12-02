import { useMemo } from 'react';
import type { Report } from '@hb/shared';
import { href } from '../../app/router.ts';
import { preBuyChecks, preBuySummary, type PreBuyId } from '../../lib/preBuy.ts';
import { Icon } from '../../ui/Icon.tsx';

/**
 * "Before you add" — three honest questions in the Add sheet, with the bear case,
 * the open questions and the sell signals right there to read. Optional: never blocks adding.
 */
export function PreBuyCheck({ report, ticked, onToggle }: {
  report: Report; ticked: Set<PreBuyId>; onToggle: (id: PreBuyId) => void;
}) {
  const checks = useMemo(() => preBuyChecks(report), [report]);
  const summary = preBuySummary(checks.filter((c) => ticked.has(c.id)).length, checks.length);
  return (
    <section className="prebuy" aria-labelledby="prebuy-head">
      <div className="spread" style={{ alignItems: 'baseline' }}>
        <h3 id="prebuy-head" className="title-s">Before you add — 3 honest questions</h3>
        <span className="faint num" style={{ fontSize: 12 }}>{ticked.size}/{checks.length}</span>
      </div>
      <ul className="prebuy-list">
        {checks.map((c) => {
          const on = ticked.has(c.id);
          return (
            <li key={c.id} className={`prebuy-item${on ? ' on' : ''}`}>
              <button type="button" className="prebuy-toggle" aria-pressed={on} onClick={() => onToggle(c.id)}>
                <span className="prebuy-box" aria-hidden="true">{on && <Icon name="check" size={15} strokeWidth={2.6} />}</span>
                <span className="prebuy-title">{c.title}</span>
              </button>
              <p className="prebuy-detail">{c.detail}</p>
              {c.points.map((p) => (
                <div key={p.label} className="prebuy-points">
                  <span className="prebuy-label">{p.label}</span>
                  <ul>{p.items.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              ))}
              {c.id === 'hold' && (
                <a className="prebuy-link" href={href({ name: 'learn', term: 'drawdown' })}>
                  <Icon name="book" size={15} /> What a 50% drop feels like
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <p className={`prebuy-summary ${summary.tone}`} role="status">{summary.text}</p>
    </section>
  );
}
