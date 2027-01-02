import type { Report } from '@hb/shared';
import { localMoney, moneyLine, yardstick } from '../../lib/localMoney.ts';

/** Numbers tab, companies that don't report in dollars: why the page has two currencies, and what one is in the other. */
export function MoneyNote({ report }: { report: Report }) {
  const m = localMoney(report);
  if (!m) return null;
  const y = yardstick(m);
  return (
    <section className="card tight money-note" aria-labelledby="money-note" data-spot="money-note">
      <h2 id="money-note">Why you see both $ and {m.symbol}</h2>
      <p>
        {report.ticker} reports in {m.name}, so Claude’s sentences use {m.symbol}. The big numbers and charts are in US dollars, so you can compare companies.
        {y && <> <b>{y}</b> at the rate Claude used.</>}
      </p>
    </section>
  );
}

/** Text that uses the company's money: what it's worth, once. `named` says whose money it is, away from the report's own tabs. */
export function MoneyLine({ report, texts, named }: { report: Report; texts: string[]; named?: boolean }) {
  const line = moneyLine(texts, localMoney(report), named ? report.ticker : undefined);
  return line && <p className="money-line">{line}</p>;
}
