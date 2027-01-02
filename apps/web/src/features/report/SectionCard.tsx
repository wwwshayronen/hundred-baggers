import type { Metric, Section } from '@hb/shared';
import { BENCHMARKS } from '../../lib/benchmark.ts';
import { formatValue } from '../../lib/format.ts';
import { localValue, type LocalMoney } from '../../lib/localMoney.ts';
import { describeTrend } from '../../lib/trend.ts';
import { GradeChip } from '../../ui/GradeChip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { SectionCharts } from './SectionCharts.tsx';
import { TrendTag } from './Trend.tsx';
import { Worded, useMarked } from '../../ui/PlainWords.tsx';

/** One question ("Is it growing?") with its verdict and metric tiles. */
export function SectionCard({ section, ticker, local, onInfo }: { section: Section; ticker: string; local: LocalMoney | null; onInfo: (m: Metric) => void }) {
  const [verdict] = useMarked([section.verdict]) ?? [];
  return (
    <section className="card rise" data-spot={`section-${section.id}`}>
      <div className="spread" style={{ alignItems: 'flex-start', marginBottom: 6 }}>
        <h3 className="title-m" tabIndex={-1} data-spot-focus>{section.title}</h3>
        <GradeChip grade={section.grade} />
      </div>
      <p className="body" style={{ marginBottom: 14 }}><Worded text={section.verdict} segs={verdict} /></p>
      <div className="metric-grid">
        {section.metrics.map((m) => {
          const trend = describeTrend(m);
          const own = localValue(m, local);
          return (
          <button key={m.key} className="metric" data-spot={m.key} onClick={() => onInfo(m)} aria-label={`${m.label}: ${formatValue(m.value, m.unit)}${own ? `, about ${own}` : ''}${trend ? `, ${trend.short.toLowerCase()}` : ''} (${BENCHMARKS[m.key].short.toLowerCase()}). What does this mean?`}>
            <span className="metric-label">
              {m.label}
              <span style={{ color: 'var(--faint)' }}><Icon name="info" size={16} /></span>
            </span>
            <span className={`metric-value num ${m.grade}`}>{formatValue(m.value, m.unit)}{own && <small className="metric-own">≈ {own}</small>}</span>
            {m.series && m.series.length > 1 && <Spark values={m.series.map((p) => p.value)} grade={m.grade} />}
            {trend && <TrendTag trend={trend} />}
            <span className="metric-bench">{BENCHMARKS[m.key].short}</span>
          </button>
          );
        })}
      </div>
      <SectionCharts metrics={section.metrics} ticker={ticker} inDollars={!!local} />
    </section>
  );
}

function Spark({ values, grade }: { values: number[]; grade: Metric['grade'] }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${22 - ((v - min) / (max - min || 1)) * 20}`).join(' ');
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" style={{ width: '100%', height: 22 }} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={`var(--${grade})`} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
