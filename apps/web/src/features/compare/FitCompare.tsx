import { useMemo, useState } from 'react';
import type { Report } from '@hb/shared';
import type { Comparison } from '../../lib/compare.ts';
import { fitDiff, type FitSide } from '../../lib/fitExplain.ts';
import { Icon } from '../../ui/Icon.tsx';
import { FitSheet } from '../report/FitSheet.tsx';

/** Rows shown before "Show n more" — folds only when it hides two or more. */
const PREVIEW = 4;

/**
 * "Why one fits better": the two 100× fit scores side by side, and the checklist lines and section grades where
 * the research reads differently — so a gap like 8.2 vs 5.6 has reasons you can see, not just a bigger number.
 */
export function FitCompare({ A, B, checks }: { A: Report; B: Report; checks: Comparison['checks'] }) {
  const d = useMemo(() => fitDiff(A, B), [A, B]);
  const [all, setAll] = useState(false);
  const [sheet, setSheet] = useState<FitSide | null>(null);
  const reports: Record<FitSide, Report> = { a: A, b: B };
  const folds = d.rows.length > PREVIEW + 1;
  const rows = all || !folds ? d.rows : d.rows.slice(0, PREVIEW);

  return (
    <section className="card stack" style={{ gap: 12 }} aria-labelledby="fit-cmp">
      <div className="stack" style={{ gap: 4 }}>
        <h2 id="fit-cmp" className="title-m">Why one fits better</h2>
        <p className="body"><b>{d.headline}</b> {d.line}</p>
      </div>

      {d.rows.length > 0 && (
        <div>
        <div className="fit-cmp-sides fit-cmp-cols" aria-hidden="true"><span>{A.ticker}</span><span>{B.ticker}</span></div>
        <ul className="fit-cmp-list" role="list">
          {rows.map((r) => (
            <li key={`${r.kind}-${r.key}`} className="fit-cmp-row">
              <b>{r.label}</b>
              <span className="fit-cmp-sides">
                {(['a', 'b'] as const).map((side) => {
                  const s = r[side];
                  return (
                    <span key={side} className={`fit-cmp-side ${r.favours === side ? 'wins' : ''}`}>
                      <span className={`fit-mark ${s.tone}`} aria-hidden="true">
                        <Icon name={s.tone === 'good' ? 'check' : s.tone === 'bad' ? 'x' : 'question'} size={12} />
                      </span>
                      <span style={{ minWidth: 0 }}><span className="sr-only">{reports[side].ticker}: </span><span className={`fit-status ${s.tone}`}>{s.status}</span></span>
                    </span>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
        </div>
      )}
      {folds && (
        <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? 'Show fewer' : `Show ${d.rows.length - PREVIEW} more`}
        </button>
      )}

      <div className="fit-cmp-btns">
        {(['a', 'b'] as const).map((side) => (
          <button key={side} className="btn small" onClick={() => setSheet(side)} aria-haspopup="dialog">
            <Icon name="info" size={14} /> {reports[side].ticker}’s {reports[side].fitScore.toFixed(1)}
          </button>
        ))}
      </div>
      <p className="faint" style={{ fontSize: 12 }}>
        {A.ticker} gets a clear “yes” on {checks.a.pass} of the {checks.a.total} checklist lines, {B.ticker} on {checks.b.pass} of {checks.b.total}.
        The score is Claude’s overall call, so it isn’t a count of these lines — a higher score means a closer fit to the
        profile, not a better buy.
      </p>

      {(['a', 'b'] as const).map((side) => (
        <FitSheet key={side} report={reports[side]} open={sheet === side} onClose={() => setSheet(null)} />
      ))}
    </section>
  );
}
