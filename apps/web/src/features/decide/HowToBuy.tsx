import { useMemo, useState } from 'react';
import type { Report } from '@hb/shared';
import { href } from '../../app/router.ts';
import { buyHeadsUp, buySteps, buySum, coinWarning, EXAMPLE, listingFor, spreadExample, spreadPrices } from '../../lib/howToBuy.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useMoneyPlan } from '../plan/planStore.ts';

/** The guide, folded, inside the Add sheet. The app never trades; this only explains. */
export function HowToBuy({ report }: { report: Report }) {
  const l = listingFor(report.exchange);
  return (
    <details className="howbuy">
      <summary>
        <span className="howbuy-icon" aria-hidden="true"><Icon name="question" size={16} /></span>
        <span style={{ flex: 1 }}>
          <span className="howbuy-title">Never bought a stock? How to buy {report.ticker}</span>
          <span className="howbuy-sub">{l.place && l.currency ? `In ${l.place}, in ${l.currency}` : '4 steps at your own broker'} · 1 min read</span>
        </span>
        <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={18} /></span>
      </summary>
      <BuyGuide report={report} />
    </details>
  );
}

/** Beside your call: what buying takes when any broker app won't do, before you decide. Nothing for an ordinary US stock. */
export function BuyHeadsUp({ report }: { report: Report }) {
  const note = buyHeadsUp(report.exchange);
  return note && <BuyRow report={report} title={note.title} body={note.body} heedful />;
}

/** A row that opens the guide in its own sheet. */
export function BuyRow({ report, title, body, heedful = false }: { report: Report; title: string; body: string; heedful?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`buy-row${heedful ? ' heedful' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name={heedful ? 'info' : 'question'} size={18} />
        <span style={{ flex: 1, minWidth: 0 }}><b>{title}</b><span className="faint">{body}</span></span>
        <Icon name="chevron" size={16} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`How to buy ${report.ticker}`}>
        <BuyGuide report={report} />
      </Sheet>
    </>
  );
}

/** Where this stock trades and what that means, then four steps at your own broker, in this stock's own money. */
export function BuyGuide({ report }: { report: Report }) {
  const listing = useMemo(() => listingFor(report.exchange), [report.exchange]);
  const plan = useMoneyPlan();
  const steps = useMemo(() => buySteps(report, plan), [report, plan]);
  const example = useMemo(() => spreadPrices(report.exchange), [report.exchange]);
  const pence = useMemo(() => coinWarning(report), [report]);

  return (
    <div className="howbuy-body">
      <div className="howbuy-where">
        <div className="spread" style={{ alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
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
              {s.id === 'amount' && <Shares report={report} />}
              {s.id === 'limit' && (
                <>
                  {pence && <p className="howbuy-pence"><Icon name="info" size={16} /><span>{pence}</span></p>}
                  <div className="howbuy-spread" role="group" aria-label="Example: the gap between buyers and sellers">
                    <span className="prebuy-label howbuy-example">Example, not {report.ticker}’s price</span>
                    <div className="howbuy-quote"><span className="faint">Buyers offer</span><b className="num">{example.bid}</b></div>
                    <div className="howbuy-gap" aria-hidden="true"><span>{spreadExample(EXAMPLE.bid, EXAMPLE.ask).pct}% gap</span></div>
                    <div className="howbuy-quote" style={{ textAlign: 'right', alignItems: 'flex-end' }}><span className="faint">Sellers ask</span><b className="num">{example.ask}</b></div>
                    <p className="howbuy-spread-note">
                      A market order buys at {example.ask} straight away. On {example.per1000} that gap alone costs about <b className="num">{example.cost}</b> — more if few shares are for sale. A limit order at {example.middle} waits for a better price.
                    </p>
                  </div>
                </>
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
  );
}

/** Step 2 in numbers: what one share cost and, with a money plan, how many your amount buys. Nothing when the research gives no price. */
function Shares({ report }: { report: Report }) {
  const plan = useMoneyPlan();
  const sum = useMemo(() => buySum(report, plan), [report, plan]);
  if (!sum) return null;
  const { price, priceUsd, plan: p } = sum;
  return (
    <div className="howbuy-sum">
      <dl>
        <div><dt>One share{price.when ? `, ${price.when}` : ' when researched'}</dt><dd className="num">{price.text}{priceUsd && <span className="faint"> · about {priceUsd}</span>}</dd></div>
        {p?.local && <div><dt>Your {p.usd} in {listingFor(report.exchange).currency}</dt><dd className="num">about {p.local}</dd></div>}
        {p && p.shares > 0 && <div className="total"><dt>That buys</dt><dd className="num">about {p.shares.toLocaleString('en-US')} {p.shares === 1 ? 'share' : 'shares'}</dd></div>}
      </dl>
      <p>
        {p && p.shares === 0 && 'One share costs more than your plan’s amount for one stock. Some brokers sell part of a share; yours may not. '}
        {priceUsd ? 'The price and the exchange rate have moved since: do this sum again with today’s.' : 'The price has moved since: do this sum again with today’s.'}
      </p>
    </div>
  );
}
