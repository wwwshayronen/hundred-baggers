import { useMemo, useState, type ReactNode } from 'react';
import type { Metric, MetricKey, Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { goBack, href, navigate } from '../../app/router.ts';
import { STAND_LABEL, standOf } from '../../lib/compareNext.ts';
import { compareReports, type CompareCell, type CompareRow, type Side } from '../../lib/compare.ts';
import { GLOSSARY } from '../../lib/glossary.ts';
import { localMoney, localValue } from '../../lib/localMoney.ts';
import { formatValue, gradeLabel } from '../../lib/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { ComparePicker } from './ComparePicker.tsx';
import { FitCompare } from './FitCompare.tsx';
import { WhatNow } from './WhatNow.tsx';

const leave = () => goBack({ name: 'history' });

/** Two researched companies side by side: the same numbers, graded the same way. */
export function CompareScreen({ a, b }: { a: string; b?: string }) {
  const ra = useResource(`report:${a}`, () => api.report(a));
  const rb = useResource(b ? `report:${b}` : 'report:none', () => (b ? api.report(b) : Promise.resolve(null)));
  const [picking, setPicking] = useState(false);

  const head = (
    <header className="spread">
      <button className="icon-btn" onClick={leave} aria-label="Back"><Icon name="back" /></button>
      {b && <button className="btn small" onClick={() => setPicking(true)}><Icon name="swap" size={16} /> Change</button>}
    </header>
  );

  if (ra.error && !ra.data) return <main className="screen">{head}<LoadError what="this comparison" error={ra.error} onRetry={ra.reload} /></main>;
  if (!ra.data) return <main className="screen">{head}<div className="skeleton" style={{ height: 120 }} /><div className="skeleton" style={{ height: 320 }} /></main>;
  const A = ra.data;

  if (!b) {
    return (
      <main className="screen">
        {head}
        <div>
          <div className="eyebrow">Compare side by side</div>
          <h1 className="title-xl">{A.ticker} vs …</h1>
          <p className="muted" style={{ marginTop: 6 }}>Pick a company to line up next to {A.ticker}. Same numbers, graded the same way.</p>
        </div>
        <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <ComparePicker exclude={A.id} onPick={(id) => navigate({ name: 'compare', a: A.id, b: id })} />
        </section>
      </main>
    );
  }

  const picker = (
    <Sheet open={picking} onClose={() => setPicking(false)} title={`Compare ${A.ticker} with…`}>
      <ComparePicker exclude={A.id} current={b} onPick={(id) => { setPicking(false); navigate({ name: 'compare', a: A.id, b: id }); }} />
    </Sheet>
  );

  if (rb.error && !rb.data) return <main className="screen">{head}<LoadError what="this comparison" error={rb.error} onRetry={rb.reload} />{picker}</main>;
  if (!rb.data) return <main className="screen">{head}<div className="skeleton" style={{ height: 120 }} /><div className="skeleton" style={{ height: 320 }} />{picker}</main>;
  return <Comparison A={A} B={rb.data} head={head} picker={picker} />;
}

function Comparison({ A, B, head, picker }: { A: Report; B: Report; head: ReactNode; picker: ReactNode }) {
  const c = useMemo(() => compareReports(A, B), [A, B]);
  const [info, setInfo] = useState<MetricKey | null>(null);
  const { data: held } = useResource('portfolio', api.portfolio);
  const tickers: Record<Side, string> = { a: A.ticker, b: B.ticker };
  const foreign = [A, B].flatMap((r) => { const m = localMoney(r); return m ? [`${r.ticker} reports in ${m.name}`] : []; });

  return (
    <main className="screen">
      {head}
      <div>
        <div className="eyebrow">Compare side by side</div>
        <h1 className="title-xl">{A.ticker} vs {B.ticker}</h1>
      </div>

      <section className="cmp-heads" aria-label="Companies">
        {([A, B] as const).map((r, i) => {
          const side: Side = i === 0 ? 'a' : 'b';
          const won = c.fitWinner === side;
          return (
            <a key={r.id} className="cmp-head" href={href({ name: 'report', id: r.id })}>
              <span className="avatar" style={{ width: 36, height: 36 }}>{r.ticker.slice(0, 4)}</span>
              <span style={{ minWidth: 0 }}>
                <b style={{ display: 'block' }}>{r.ticker}</b>
                <span className="faint cmp-name">{r.name}</span>
              </span>
              <span className="cmp-fit">
                <span className={`num ${won ? 'good' : ''}`}>{r.fitScore.toFixed(1)}</span>
                <small className="faint">100× fit</small>
              </span>
              {/* Blank until your 10 is known: "no call yet" on a stock you own would be wrong. */}
              <span className={`cmp-stand${held && standOf(r, held) === 'own' ? ' own' : ''}`}>{held ? STAND_LABEL[standOf(r, held)] : '\u00a0'}</span>
            </a>
          );
        })}
      </section>

      <section className="card hero stack" style={{ gap: 10 }}>
        <p style={{ fontSize: 17, fontWeight: 600 }}>{c.headline}</p>
        <div className="cmp-tally" aria-hidden="true">
          {c.tally.a > 0 && <span className="cmp-bar a" style={{ flex: c.tally.a }} />}
          {c.tally.even > 0 && <span className="cmp-bar even" style={{ flex: c.tally.even }} />}
          {c.tally.b > 0 && <span className="cmp-bar b" style={{ flex: c.tally.b }} />}
        </div>
        <div className="spread faint" style={{ fontSize: 12 }}>
          <span>{A.ticker} stronger · {c.tally.a}</span><span>Even · {c.tally.even}</span><span>{B.ticker} stronger · {c.tally.b}</span>
        </div>
        {c.twist && <p style={{ fontSize: 14 }}>{c.twist}</p>}
      </section>

      {c.apart.length > 0 && (
        <section className="card cmp-apart" aria-labelledby="cmp-apart">
          <h2 id="cmp-apart" className="title-m">What sets them apart</h2>
          {c.apart.map((row) => (
            <div key={row.key} className="cmp-row">
              <RowLabel row={row} onInfo={setInfo} />
              <p className="cmp-means">{row.meaning}</p>
              <div className="cmp-cells">
                <Cell cell={row.a} ticker={A.ticker} won={row.winner === 'a'} />
                <Cell cell={row.b} ticker={B.ticker} won={row.winner === 'b'} />
              </div>
            </div>
          ))}
        </section>
      )}

      <FitCompare A={A} B={B} checks={c.checks} />

      <WhatNow A={A} B={B} />

      <EvenNumbers even={c.even} missing={c.missing} tickers={tickers} startOpen={!c.apart.length} onInfo={setInfo} />

      <div className="row">
        <a className="btn" style={{ flex: 1 }} href={href({ name: 'report', id: A.id, tab: 'risks' })}>{A.ticker}’s risks</a>
        <a className="btn" style={{ flex: 1 }} href={href({ name: 'report', id: B.id, tab: 'risks' })}>{B.ticker}’s risks</a>
      </div>
      <p className="faint" style={{ fontSize: 12 }}>
        “Stronger” means a better rule-of-thumb grade (Strong / Okay / Weak), not a bigger number. Numbers are only part of the story:
        read each company’s risks before you decide. Not financial advice.
        {foreign.length > 0 && ` All amounts here are in US dollars; ${foreign.join(' and ')}.`}
      </p>

      <MetricInfo metricKey={info} reports={[A, B]} tickers={tickers} onClose={() => setInfo(null)} />
      {picker}
    </main>
  );
}

function RowLabel({ row, onInfo }: { row: CompareRow; onInfo: (k: MetricKey) => void }) {
  return (
    <span className="filter-label cmp-label">
      {row.label}
      <button className="info-btn" onClick={() => onInfo(row.key)} aria-label={`What does “${row.label}” mean?`}>
        <Icon name="info" size={16} />
      </button>
    </span>
  );
}

/** The numbers that don't tell the two apart: named in one line, with the values a tap away. */
function EvenNumbers({ even, missing, tickers, startOpen, onInfo }: {
  even: CompareRow[]; missing: CompareRow[]; tickers: Record<Side, string>; startOpen: boolean; onInfo: (k: MetricKey) => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const rows = [...even, ...missing];
  if (!rows.length) return null;
  const title = [even.length && `Even on ${even.length} number${even.length === 1 ? '' : 's'}`, missing.length && `${missing.length} can’t be compared`].filter(Boolean).join(' · ');
  return (
    <section className="card cmp-even">
      <h2 className="cmp-even-h">
        <button className="cmp-even-toggle" aria-expanded={open} aria-controls="cmp-even-body" onClick={() => setOpen((o) => !o)}>
          <span className="cmp-even-text">
            <b>{title}</b>
            <span className="muted">{open ? 'Same grade, or too close to call.' : rows.map((r) => r.label).join(', ')}</span>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      </h2>
      <div id="cmp-even-body" hidden={!open}>
        <div className="cmp-even-row cmp-even-cols" aria-hidden="true"><span /><span>{tickers.a}</span><span>{tickers.b}</span></div>
        {rows.map((row) => (
          <div key={row.key} className="cmp-even-row">
            <span className="cmp-even-name">
              <RowLabel row={row} onInfo={onInfo} />
              <EvenNote row={row} tickers={tickers} />
            </span>
            {(['a', 'b'] as const).map((side) => (
              <span key={side} className="num cmp-even-value"><span className="sr-only">{tickers[side]}: </span>{row[side].grade ? row[side].text : 'No data'}</span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function EvenNote({ row, tickers }: { row: CompareRow; tickers: Record<Side, string> }) {
  if (row.close) return <span className="cmp-grade">Too close to call</span>;
  if (row.a.grade && row.b.grade) return <span className={`cmp-grade ${row.a.grade}`}><span className="dot" />Both {gradeLabel[row.a.grade].toLowerCase()}</span>;
  const none = (['a', 'b'] as const).filter((side) => !row[side].grade).map((side) => tickers[side]);
  return <span className="cmp-grade">No figure for {none.join(' or ')}</span>;
}

function Cell({ cell, ticker, won }: { cell: CompareCell; ticker: string; won: boolean }) {
  const grade = cell.grade ? gradeLabel[cell.grade] : 'No data';
  return (
    <div className={`cmp-cell${won ? ' won' : ''}`}>
      <span className="cmp-cell-top"><b>{ticker}</b><span className={`cmp-grade ${cell.grade ?? ''}`}><span className="dot" />{grade}</span></span>
      <span className="num cmp-value">{cell.text}</span>
      {won && <span className="sr-only">Stronger</span>}
    </div>
  );
}

/** ⓘ for a compared number: what it means, then what Claude wrote about it for each company. */
function MetricInfo({ metricKey, reports, tickers, onClose }: { metricKey: MetricKey | null; reports: [Report, Report]; tickers: Record<Side, string>; onClose: () => void }) {
  const g = metricKey ? GLOSSARY[metricKey] : null;
  const find = (r: Report): Metric | undefined => r.sections.flatMap((s) => s.metrics).find((m) => m.key === metricKey);
  const label = metricKey ? find(reports[0])?.label ?? find(reports[1])?.label ?? '' : '';
  return (
    <Sheet open={!!metricKey} onClose={onClose} title={label}>
      {g && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="faint" style={{ fontSize: 12 }}>Pros call it: {g.term}</div>
          <div><div className="title-m">What it means</div><p className="body">{g.what}</p></div>
          <div><div className="title-m">What good looks like</div><p className="body">{g.good}</p></div>
          {reports.map((r, i) => {
            const m = find(r);
            const own = m && localValue(m, localMoney(r));
            return m?.explain ? (
              <div key={r.id} className="card tight" style={{ background: 'var(--accent-soft)', borderColor: 'transparent' }}>
                <div className="eyebrow" style={{ color: 'var(--accent)', marginBottom: 4 }}>For {tickers[i === 0 ? 'a' : 'b']}</div>
                {own && <p className="num" style={{ fontWeight: 600, marginBottom: 4 }}>{formatValue(m.value, m.unit)} ≈ {own}</p>}
                <p>{m.explain}</p>
              </div>
            ) : null;
          })}
        </div>
      )}
    </Sheet>
  );
}
