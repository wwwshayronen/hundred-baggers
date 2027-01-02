import type { Report } from '@hb/shared';
import { ownedBefore } from '../../lib/sellCheck.ts';

/**
 * In the Add sheet for a stock you once sold: when it left and why, before you buy it back. The first time isn't
 * erased — it stays in your file. Nothing for a stock you've never owned.
 */
export function OwnedBefore({ report }: { report: Report }) {
  const before = ownedBefore(report);
  if (!before) return null;
  return (
    <section className="owned-before" aria-labelledby="owned-before-head">
      <h3 id="owned-before-head" className="title-s">You’ve owned {report.ticker} before</h3>
      <p>{before.line}</p>
      {before.why && <blockquote className="decided-note"><span className="faint">{before.why.label}</span>{before.why.text}</blockquote>}
      <p>{before.ask}</p>
      <p className="faint">Your file on {report.ticker} keeps what happened before.</p>
    </section>
  );
}
