import { useState } from 'react';
import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { money } from '../../lib/format.ts';
import { verdict } from '../../lib/simulation.ts';
import { DEFAULT_YEARS, roughly } from '../../lib/twinEngines.ts';
import { hangsOn, joinNames, roughMoney, tenResult, yourTen } from '../../lib/yourTen.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';

/** Your real stocks on the estimates in their research, and what happens to the total when one of them fails. */
export function YourTen({ stake, startTenth, indexPct }: { stake: number; startTenth: number; indexPct: number }) {
  const { data, error, reload } = useResource('portfolio', api.portfolio);
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());

  if (!data && error) return <LoadError what="your stocks" error={error} onRetry={reload} safe="Your stocks and notes are safe" />;
  if (!data) return <div className="skeleton" style={{ height: 420 }} />;
  if (!data.length) return (
    <section className="card tight ten-empty" aria-labelledby="ten-title">
      <h2 id="ten-title">Your own stocks</h2>
      <p className="muted">Once you add a stock to your 10, you’ll see here what its research expects, and what happens if that goes wrong.</p>
    </section>
  );

  const { stocks, leftOut } = yourTen(data);
  const n = stocks.length;
  const out = stocks.filter((s) => failed.has(s.slot));
  const { paidIn, value, index } = tenResult(stocks, stake, indexPct, failed);
  const said = verdict(value, paidIn, index);
  const hangs = hangsOn(stocks, indexPct);
  const toggle = (slot: number) => setFailed((f) => {
    const next = new Set(f);
    if (!next.delete(slot)) next.add(slot);
    return next;
  });

  return (
    <section className="card ten" data-spot="ten" aria-labelledby="ten-title">
      <h2 id="ten-title" className="title-m">{!n ? 'Your own stocks' : leftOut.length ? `${n} of your ${data.length} stocks` : n === 1 ? `Your stock: ${stocks[0]!.ticker}` : `Your ${n} stocks`}</h2>
      {n > 0 && (
        <>
          <p className="muted ten-intro">
            {money(stake, { compact: false })}{n > 1 ? ' in each' : ''}, left alone for {DEFAULT_YEARS} years, <b>if {!out.length ? `the estimate in ${n > 1 ? 'every' : 'its'} report comes true` : out.length < n ? 'the other estimates come true' : 'they all fail'}</b>.
          </p>
          <div aria-live="polite">
            <div className="ten-sums">
              <div>
                <span className="faint">{out.length ? `With ${out.length} failing` : 'If all goes to plan'}</span>
                <b className="num">{money(value)}</b>
              </div>
              <div>
                <span className="faint">Index fund</span>
                <b className="num muted">{money(index)}</b>
              </div>
              <div>
                <span className="faint">You put in</span>
                <b className="num muted">{money(paidIn)}</b>
              </div>
            </div>
            <p className={`ten-says ${out.length || said?.tone !== 'good' ? said?.tone ?? '' : ''}`}>
              {out.length > 0 && <>If {out.length === n && n > 1 ? 'all of them' : out.length <= 3 ? joinNames(out.map((s) => s.ticker)) : `${out.length} of them`} went to zero: </>}
              {out.length ? said?.text.replace(/^You/, 'you') : hangs ?? said?.text}
            </p>
          </div>
          <div className="spread ten-try">
            <p className="faint">Small companies often miss their estimates. Tap <b>Works out</b> to see your total if one fails.</p>
            {out.length > 0 && <button className="btn ghost small" onClick={() => setFailed(new Set())}>Undo all</button>}
          </div>
        </>
      )}
      <ul className="ten-list">
        {stocks.map((s) => {
          const fails = failed.has(s.slot);
          return (
            <li key={s.slot} className={fails ? 'is-out' : undefined}>
              <a href={href({ name: 'report', id: s.reportId, tab: 'story', focus: ['engines'] })} aria-label={`${s.ticker}: see how its estimate adds up`}>
                <b>{s.ticker}</b>
                <span className="faint num">{fails ? `${money(stake)} → $0` : `${roughly(s.total)} · ${money(roughMoney(stake * s.total))}`}</span>
              </a>
              <button className={`ten-toggle ${fails ? 'bad' : ''}`} aria-label={`${s.ticker}: ${fails ? 'fails' : 'works out'}. Change`} onClick={() => toggle(s.slot)}>
                <Icon name={fails ? 'x' : 'check'} size={14} strokeWidth={2.4} /> {fails ? 'Fails' : 'Works out'}
              </button>
            </li>
          );
        })}
        {leftOut.map((s) => (
          <li key={s.slot} className="is-left">
            <a href={href({ name: 'report', id: s.reportId })}>
              <b>{s.ticker}</b>
              <span className="faint">{s.why === 'unreachable' ? 'Its research couldn’t load just now' : 'No growth estimate in its research'}{n > 0 ? ', so it isn’t counted' : ''}</span>
            </a>
          </li>
        ))}
      </ul>
      {n > 0 && <p className="faint ten-foot">Tap a name to see where its number comes from. {money(stake, { compact: false })} is {stake === startTenth ? 'a tenth of your starting amount, which you can change below' : 'an example'}. Not a forecast: taxes, fees and rising prices aren’t counted, and the index fund grows {indexPct}% a year here.</p>}
    </section>
  );
}
