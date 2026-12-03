import type { Metric } from '@hb/shared';
import { href } from '../../app/router.ts';
import { Icon } from '../../ui/Icon.tsx';
import { formatValue } from '../../lib/format.ts';
import { GLOSSARY } from '../../lib/glossary.ts';
import { GradeChip } from '../../ui/GradeChip.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { Benchmark } from './Benchmark.tsx';
import { MetricChart } from './MetricChart.tsx';
import { TrendCard } from './Trend.tsx';
import { describeTrend } from '../../lib/trend.ts';

/** The ⓘ explanation: what it means in general, then what it means for this company. */
export function MetricSheet({ metric, ticker, onClose }: { metric: Metric | null; ticker: string; onClose: () => void }) {
  const g = metric ? GLOSSARY[metric.key] : null;
  return (
    <Sheet open={!!metric} onClose={onClose} title={metric?.label ?? ''}>
      {metric && g && (
        <div className="stack" style={{ gap: 16 }}>
          <div className="spread">
            <div>
              <div className="num" style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em' }}>{formatValue(metric.value, metric.unit)}</div>
              <div className="faint" style={{ fontSize: 12 }}>Pros call it: {g.term}</div>
            </div>
            <GradeChip grade={metric.grade} />
          </div>

          {metric.explain && (
            <div className="card tight" style={{ background: 'var(--accent-soft)', borderColor: 'transparent' }}>
              <div className="eyebrow" style={{ color: 'var(--accent)', marginBottom: 4 }}>For {ticker}</div>
              <p>{metric.explain}</p>
            </div>
          )}

          <Benchmark metric={metric} ticker={ticker} />

          {(() => { const t = describeTrend(metric); return t && <TrendCard trend={t} />; })()}
          <MetricChart metric={metric} />

          <div className="stack" style={{ gap: 14 }}>
            <div><div className="title-m">What it means</div><p className="body">{g.what}</p></div>
            <div><div className="title-m">What good looks like</div><p className="body">{g.good}</p></div>
            <div><div className="title-m">Why it matters for a 100-bagger</div><p className="body">{g.why100x}</p></div>
          </div>
          <a className="btn ghost" href={href({ name: 'learn', term: metric.key })} style={{ alignSelf: 'flex-start' }}>
            <Icon name="book" size={18} />More investing words
          </a>
          <p className="faint" style={{ fontSize: 12 }}>
            Source: {metric.source === 'data-provider' ? 'company filings via data provider' : 'Claude’s web research — double-check before acting'}
          </p>
        </div>
      )}
    </Sheet>
  );
}
