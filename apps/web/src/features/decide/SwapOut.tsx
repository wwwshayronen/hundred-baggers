import { useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import type { PortfolioItem } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { leavingLine, swapFit, swapHint, swapReasons, type SwapReason } from '../../lib/swap.ts';
import { Icon } from '../../ui/Icon.tsx';

/**
 * "Replace a stock" in the Add sheet: who leaves, how the two compare, what happens to the old one's story, and why —
 * one optional tap. The suggested stock is shown on its own; the full list opens only if you want another.
 */
export function SwapOut({ report, holdings, out, full, reason, onReason, onPick, onClose }: {
  report: Report;
  /** Weakest 100× fit first. */
  holdings: PortfolioItem[];
  out: PortfolioItem;
  full: boolean;
  reason: SwapReason | null;
  onReason: (r: SwapReason | null) => void;
  onPick: (reportId: string) => void;
  onClose: () => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);
  const weakest = holdings[0]?.fitScore != null ? holdings[0].reportId : null;
  const fit = swapFit(report, out);
  const hint = reason ? swapHint(reason, out.ticker) : null;
  const pick = (id: string) => {
    onPick(id);
    setChoosing(false);
    // The list you were in is gone: land on the stock you chose.
    requestAnimationFrame(() => headRef.current?.focus());
  };

  if (choosing) {
    return (
      <section className="swap" aria-labelledby="swap-head">
        <h3 id="swap-head" className="title-s">Which one leaves your 10?</h3>
        <p className="faint swap-sub">Weakest 100× fit first. {report.ticker} scores {report.fitScore.toFixed(1)}.</p>
        <ul className="swap-list">
          {holdings.map((h) => (
            <li key={h.reportId}>
              <button type="button" className="swap-row" aria-current={h.reportId === out.reportId || undefined} autoFocus={h.reportId === out.reportId} onClick={() => pick(h.reportId)}>
                <span className="avatar">{h.ticker.slice(0, 4)}</span>
                <span className="swap-name"><b>{h.ticker}</b><span className="faint">{h.name}</span></span>
                {h.reportId === weakest && <span className="chip ok">Weakest</span>}
                <span className="num swap-score"><span className="sr-only">100× fit </span>{h.fitScore?.toFixed(1) ?? '—'}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="swap" aria-labelledby="swap-head">
      <div className="spread">
        <h3 id="swap-head" ref={headRef} tabIndex={-1} className="title-s">{out.ticker} leaves your 10</h3>
        {holdings.length > 1 && <button type="button" className="btn ghost small" onClick={() => setChoosing(true)}>Choose another</button>}
      </div>
      <p className="faint swap-sub">
        {full ? 'Your 10 slots are full. ' : ''}{out.reportId === weakest ? `Suggested because ${out.name} has your weakest 100× fit.` : out.name}
      </p>

      <div className="swap-card">
        <p className={`swap-fit is-${fit.tone}`}>{fit.text}</p>
        <a className="swap-link" href={href({ name: 'compare', a: report.id, b: out.reportId })} onClick={onClose}>
          Compare them side by side <Icon name="chevron" size={14} />
        </a>
        <div className="swap-story">
          <span className="faint">{leavingLine(out)}</span>
          {out.note.trim()
            ? <blockquote className="decided-note"><span className="faint">Why you bought it</span>{out.note}</blockquote>
            : <span className="faint">You didn’t write down why you bought it.</span>}
        </div>
      </div>

      <div className="field">
        <span id="swap-why" className="label">Why are you letting {out.ticker} go? <span className="faint">(optional)</span></span>
        <div className="idea-chips" role="group" aria-labelledby="swap-why">
          {swapReasons(report.ticker).map((r) => {
            const on = reason === r.id;
            return (
              <button key={r.id} type="button" className="chip select idea call-reason" aria-pressed={on} onClick={() => onReason(on ? null : r.id)}>
                <Icon name={on ? 'check' : 'plus'} size={14} strokeWidth={2.2} /> {r.label}
              </button>
            );
          })}
        </div>
        <div aria-live="polite">
          {hint && <p className="swap-hint">{hint.text}</p>}
        </div>
        {hint?.check && (
          <a className="swap-link" href={href({ name: 'sell', slot: out.slot })} onClick={onClose}>
            Check {out.ticker}’s story first <Icon name="chevron" size={14} />
          </a>
        )}
      </div>

      <p className="swap-keeps"><Icon name="book" size={16} /><span>{out.ticker} moves to your watchlist. Your reasons and check-ups stay in its file.</span></p>
    </section>
  );
}
