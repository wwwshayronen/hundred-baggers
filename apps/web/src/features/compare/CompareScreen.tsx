import { useMemo, useState, type ReactNode } from 'react';
import type { Metric, MetricKey, Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href, navigate } from '../../app/router.ts';
import { compareReports, type CompareCell, type Side } from '../../lib/compare.ts';
import { GLOSSARY } from '../../lib/glossary.ts';
import { gradeLabel } from '../../lib/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { ComparePicker } from './ComparePicker.tsx';
import { FitCompare } from './FitCompare.tsx';

const goBack = () => (history.length > 1 ? history.back() : navigate({ name: 'history' }));

/** Two researched companies side by side: the same numbers, graded the same way. */
export function CompareScreen({ a, b }: { a: string; b?: string }) {
  const ra = useResource(`report:${a}`, () => api.report(a));
  const rb = useResource(b ? `report:${b}` : 'report:none', () => (b ? api.report(b) : Promise.resolve(null)));
  const [picking, setPicking] = useState(false);

  const head = (
    <header className="spread">
      <button className="icon-btn" onClick={goBack} aria-label="Back"><Icon name="back" /></button>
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
  const tickers: Record<Side, string> = { a: A.ticker, b: B.ticker };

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
        <p className="muted" style={{ fontSize: 13 }}>
          100-bagger checklist: {A.ticker} gets a clear “yes” on {c.checks.a.pass} of {c.checks.a.total}, {B.ticker} on {c.checks.b.pass} of {c.checks.b.total}.
        </p>
      </section>

      <FitCompare A={A} B={B} />

      {c.groups.map((g) => (
        <section key={g.id} className="card" style={{ paddingTop: 14, paddingBottom: 6 }}>
          <h2 className="title-m" style={{ marginBottom: 4 }}>{g.title}</h2>
          {g.rows.map((row) => (
            <div key={row.key} className="cmp-row">
              <span className="filter-label">
                {row.label}
                <button className="info-btn" onClick={() => setInfo(row.key)} aria-label={`What does “${row.label}” mean?`}>
                  <Icon name="info" size={16} />
                </button>
              </span>
              <div className="cmp-cells">
                <Cell cell={row.a} ticker={A.ticker} won={row.winner === 'a'} />
                <Cell cell={row.b} ticker={B.ticker} won={row.winner === 'b'} />
              </div>
            </div>
          ))}
        </section>
      ))}

      <div className="row">
        <a className="btn" style={{ flex: 1 }} href={href({ name: 'report', id: A.id })}>{A.ticker} research</a>
        <a className="btn" style={{ flex: 1 }} href={href({ name: 'report', id: B.id })}>{B.ticker} research</a>
      </div>
      <p className="faint" style={{ fontSize: 12 }}>
        “Stronger” means a better rule-of-thumb grade (Strong / Okay / Weak), not a bigger number. Numbers are only part of the story —
        read each company’s risks before you decide. Not financial advice.
      </p>

      <MetricInfo metricKey={info} reports={[A, B]} tickers={tickers} onClose={() => setInfo(null)} />
      {picker}
    </main>
  );
}

function Cell({ cell, ticker, won }: { cell: CompareCell; ticker: string; won: boolean }) {
  const grade = cell.grade ? gradeLabel[cell.grade] : 'No data';
  return (
    <div className={`cmp-cell${won ? ' won' : ''}`} aria-label={`${ticker}: ${cell.text}, ${grade}${won ? ', stronger' : ''}`}>
      <span className="num cmp-value">{cell.text}</span>
      <span className={`cmp-grade ${cell.grade ?? ''}`}><span className="dot" />{grade}</span>
      {won && <span className="cmp-won"><Icon name="check" size={12} strokeWidth={3} /></span>}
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
            return m?.explain ? (
              <div key={r.id} className="card tight" style={{ background: 'var(--accent-soft)', borderColor: 'transparent' }}>
                <div className="eyebrow" style={{ color: 'var(--accent)', marginBottom: 4 }}>For {tickers[i === 0 ? 'a' : 'b']}</div>
                <p>{m.explain}</p>
              </div>
            ) : null;
          })}
        </div>
      )}
    </Sheet>
  );
}
