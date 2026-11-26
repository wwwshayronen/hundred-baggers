import type { Report } from '@hb/shared';
import { ChartCard } from '../../charts/ChartCard.tsx';
import { LineChart } from '../../charts/LineChart.tsx';
import { StatusIcon } from '../../ui/GradeChip.tsx';

export function Paragraphs({ text }: { text: string }) {
  return <div className="prose body">{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>;
}

export function StoryTab({ report }: { report: Report }) {
  const t = report.twinEngines;
  const prices = report.priceHistory;
  const change = prices.length > 1 ? (prices[prices.length - 1]!.value / prices[0]!.value - 1) * 100 : null;

  return (
    <>
      <section className="card rise">
        <div className="eyebrow" style={{ marginBottom: 8 }}>The story</div>
        <Paragraphs text={report.story} />
      </section>

      <section className="card rise">
        <h3 className="title-m" style={{ marginBottom: 4 }}>The 100-bagger checklist</h3>
        <p className="muted" style={{ fontSize: 13, marginBottom: 6 }}>The traits most 100× stocks shared before they took off.</p>
        {report.checklist.map((c) => (
          <div key={c.key} className="check">
            <StatusIcon status={c.status} />
            <div><div style={{ fontWeight: 600 }}>{c.label}</div><div className="muted" style={{ fontSize: 13 }}>{c.note}</div></div>
          </div>
        ))}
      </section>

      <section className="card rise">
        <h3 className="title-m" style={{ marginBottom: 4 }}>How it could get to 100×</h3>
        <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
          Two engines multiply each other: the business grows, and investors pay more for each dollar it earns.
        </p>
        <div className="metric-grid" style={{ marginBottom: 12 }}>
          <div className="metric" style={{ minHeight: 0 }}>
            <span className="metric-label">Engine 1 · profit growth</span>
            <span className="metric-value num">{t.earningsGrowthPct ?? '—'}%<small className="muted" style={{ fontSize: 13 }}> /yr</small></span>
          </div>
          <div className="metric" style={{ minHeight: 0 }}>
            <span className="metric-label">Engine 2 · valuation</span>
            <span className="metric-value num">{t.multipleNow ?? '—'}× → {t.multipleFair ?? '—'}×</span>
          </div>
        </div>
        <p className="body">{t.explain}</p>
      </section>

      {prices.length > 1 && (
        <ChartCard title={`${report.ticker} share price`} subtitle={change === null ? '' : `${change >= 0 ? '+' : ''}${change.toFixed(0)}% over the period shown`}
          footnote="Drag across the chart to read any month. Short-term moves matter little for a 10-year hold.">
          <LineChart area labels={prices.map((p) => p.label)} ariaLabel="Share price history"
            series={[{ name: 'Price', color: 'var(--series-1)', values: prices.map((p) => p.value) }]}
            format={(v) => `$${v.toFixed(2)}`} />
        </ChartCard>
      )}
    </>
  );
}
