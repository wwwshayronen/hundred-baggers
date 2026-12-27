import { useState } from 'react';
import type { Metric } from '@hb/shared';
import { ChartCard } from '../../charts/ChartCard.tsx';
import { describeTrend } from '../../lib/trend.ts';
import { Icon } from '../../ui/Icon.tsx';
import { MetricChart, MONEY_CHARTS, chartTitle } from './MetricChart.tsx';

/** The year-by-year charts behind one question, next to the numbers they belong to. */
export function SectionCharts({ metrics, ticker, inDollars }: { metrics: Metric[]; ticker: string; /** Say so: the text around the chart is in another currency. */ inDollars?: boolean }) {
  const [open, setOpen] = useState(false);
  const charted = metrics.filter((m) => (m.series?.length ?? 0) > 1 && chartTitle[m.key]);
  if (!charted.length) return null;
  const n = charted.length;
  return (
    <details className="section-charts" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
        Year by year{n > 1 ? ` · ${n} charts` : ''}
      </summary>
      {open && charted.map((m) => (
        <ChartCard key={m.key} title={chartTitle[m.key]!} subtitle={`${ticker} · ${m.series![0]!.label}–${m.series![m.series!.length - 1]!.label}${inDollars && MONEY_CHARTS.includes(m.key) ? ' · in US dollars' : ''}`}
          footnote={m.explain} summary={describeTrend(m)?.sentence}>
          <MetricChart metric={m} />
        </ChartCard>
      ))}
    </details>
  );
}
