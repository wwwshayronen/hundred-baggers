import { useMemo } from 'react';
import type { Report } from '@hb/shared';
import { href } from '../../app/router.ts';
import { buySteps, listingFor, spreadExample } from '../../lib/howToBuy.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useMoneyPlan } from '../plan/planStore.ts';

const BID = 9.8;
const ASK = 10.2;

/**
 * "Never bought a stock?" — a collapsed, plain-words guide in the Add sheet:
 * where this stock trades and what that means, then four steps at your own broker.
 * The app never trades; this only explains.
 */
export function HowToBuy({ report }: { report: Report }) {
  const listing = useMemo(() => listingFor(report.exchange), [report.exchange]);
  const plan = useMoneyPlan();
  const steps = useMemo(() => buySteps(report, plan), [report, plan]);
  const spread = spreadExample(BID, ASK);

  return (
    <details className="howbuy">
      <summary>
        <span className="howbuy-icon" aria-hidden="true"><Icon name="question" size={16} /></span>
        <span style={{ flex: 1 }}>
          <span className="howbuy-title">Never bought a stock? How to buy {report.ticker}</span>
          <span className="howbuy-sub">4 steps at your own broker · 1 min read</span>
        </span>
        <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={18} /></span>
      </summary>

      <div className="howbuy-body">
        <div className="howbuy-where">
          <div className="spread" style={{ alignItems: 'baseline', gap: 8 }}>
            <span className="prebuy-label" style={{ margin: 0 }}>Where it trades</span>
            <span className={`chip ${listing.ease.tone}`}>{listing.ease.label}</span>
          </div>
          <p className="howbuy-text"><b>{report.ticker}</b> trades on {listing.where}.</p>
          <p className="howbuy-text muted">{listing.note}</p>
          {listing.kind === 'otc' && (
            <a className="prebuy-link" style={{ marginLeft: 0 }} href={href({ name: 'learn', term: 'otc' })}>
              <Icon name="book" size={15} /> What “over the counter” means
            </a>
          )}
        </div>

        <ol className="howbuy-steps">
          {steps.map((s, i) => (
            <li key={s.id}>
              <span className="howbuy-num num" aria-hidden="true">{i + 1}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h4 className="howbuy-step-title">{s.title}</h4>
                <p className="howbuy-text muted">{s.detail}</p>
                {s.id === 'limit' && (
                  <div className="howbuy-spread" role="group" aria-label="Example: the gap between buyers and sellers">
                    <div className="howbuy-quote"><span className="faint">Buyers offer</span><b className="num">${BID.toFixed(2)}</b></div>
                    <div className="howbuy-gap" aria-hidden="true"><span>{spread.pct}% gap</span></div>
                    <div className="howbuy-quote" style={{ textAlign: 'right', alignItems: 'flex-end' }}><span className="faint">Sellers ask</span><b className="num">${ASK.toFixed(2)}</b></div>
                    <p className="howbuy-spread-note">
                      A market order buys at ${ASK.toFixed(2)} straight away. On $1,000 that gap alone costs about <b className="num">${spread.costPer1000}</b> — more if few shares are for sale. A limit order at $10.00 waits for a better price.
                    </p>
                  </div>
                )}
                {s.learn && (
                  <a className="prebuy-link" style={{ marginLeft: 0 }} href={href({ name: 'learn', term: s.learn.id })}>
                    <Icon name="book" size={15} /> {s.learn.label}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className="faint" style={{ fontSize: 12, margin: 0 }}>
          General steps, not advice for your situation. Fees and taxes depend on your broker and country.
        </p>
      </div>
    </details>
  );
}
