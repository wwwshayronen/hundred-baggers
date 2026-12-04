import { useState } from 'react';
import type { Metric, Report } from '@hb/shared';
import { ChartCard } from '../../charts/ChartCard.tsx';
import { MetricChart, chartTitle } from './MetricChart.tsx';
import { MetricSheet } from './MetricSheet.tsx';
import { describeTrend } from '../../lib/trend.ts';
import { SectionCard } from './SectionCard.tsx';

export function NumbersTab({ report }: { report: Report }) {
  const [info, setInfo] = useState<Metric | null>(null);
  const charted = report.sections.flatMap((s) => s.metrics).filter((m) => (m.series?.length ?? 0) > 1 && chartTitle[m.key]);

  return (
    <>
      <p className="muted" style={{ fontSize: 13 }}>Tap any number to learn what it means — and what it means for {report.ticker}.</p>
      {report.sections.map((s) => <SectionCard key={s.id} section={s} onInfo={setInfo} />)}
      {charted.map((m) => (
        <ChartCard key={m.key} title={chartTitle[m.key]!} subtitle={`${report.ticker} · ${m.series![0]!.label}–${m.series![m.series!.length - 1]!.label}`}
          footnote={m.explain} summary={describeTrend(m)?.sentence}>
          <MetricChart metric={m} />
        </ChartCard>
      ))}
      <MetricSheet metric={info} ticker={report.ticker} onClose={() => setInfo(null)} />
    </>
  );
}
