import type { Report } from '@hb/shared';
import { engineSum, progressTo100, type EngineSum } from '../../lib/twinEngines.ts';
import { Icon } from '../../ui/Icon.tsx';

function Words({ sum }: { sum: EngineSum }) {
  return (
    <span className="sum-text">
      <span>If Claude’s estimate holds for {sum.years} years, the stock <b>{sum.outcome}</b>.</span>{' '}
      <span className="muted">{sum.need}{sum.caution && ` ${sum.caution}`}</span>
    </span>
  );
}

/**
 * What the research's own estimate adds up to, in two sentences near the 100× fit. Plain text on Today (the card is
 * already a link). On the report it's one short button that leads to the dials, where the rest is said.
 */
export function EngineSumLine({ report, onOpen }: { report: Report; onOpen?: () => void }) {
  const sum = engineSum(report);
  if (!sum) return null;
  if (!onOpen) return <p className="sum-line"><Words sum={sum} /></p>;
  return (
    <button className="sum-line" data-spot="engine-sum" onClick={onOpen}>
      <span className="sum-text">If Claude’s estimate holds: <b>{sum.short}</b>.</span>
      <span className="sr-only"> See how it adds up.</span>
      <Icon name="chevron" size={16} />
    </button>
  );
}

/** From 1× to 100×, each step ten times the last: how far the estimate gets. */
export function EngineSumBar({ sum }: { sum: EngineSum }) {
  const fill = progressTo100(sum.total);
  return (
    <div aria-hidden="true">
      <div className="engine-bar">
        <span className={`engine-fill ${sum.reaches ? 'good' : 'ok'}`} style={{ width: `${Math.max(2, fill * 100)}%` }} />
        <span className="engine-tick" style={{ left: '50%' }} />
      </div>
      <div className="engine-scale faint num" style={{ marginTop: 4 }}><span>1×</span><span>10×</span><span>100×</span></div>
    </div>
  );
}
