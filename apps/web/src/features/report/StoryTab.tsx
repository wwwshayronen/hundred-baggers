import type { Report } from '@hb/shared';
import { ChartCard } from '../../charts/ChartCard.tsx';
import { LineChart } from '../../charts/LineChart.tsx';
import { StatusIcon } from '../../ui/GradeChip.tsx';
import { TwoEngines } from './TwoEngines.tsx';
import { LikeThis } from './LikeThis.tsx';
import { MoneyLine } from './MoneyNote.tsx';
import { StoryCard } from './StoryCard.tsx';
import { WordedParagraphs, Worded, useMarked } from '../../ui/PlainWords.tsx';

/** Research paragraphs; inside a report, money words in them can be tapped for a plain meaning. */
export function Paragraphs({ text }: { text: string }) {
  return <WordedParagraphs text={text} />;
}

export function StoryTab({ report, openAll }: { report: Report; openAll?: number }) {
  const prices = report.priceHistory;
  const notes = useMarked(report.checklist.map((c) => c.note));
  const change = prices.length > 1 ? (prices[prices.length - 1]!.value / prices[0]!.value - 1) * 100 : null;

  return (
    <>
      <MoneyLine report={report} texts={[report.story, ...report.checklist.map((c) => c.note)]} />
      <StoryCard key={report.id} story={report.story} openAll={openAll} />

      <section className="card rise">
        <h3 className="title-m" style={{ marginBottom: 4 }}>The 100-bagger checklist</h3>
        <p className="muted" style={{ fontSize: 13, marginBottom: 6 }}>The traits most 100× stocks shared before they took off.</p>
        {report.checklist.map((c, i) => (
          <div key={c.key} className="check" data-spot={`check-${c.key}`}>
            <StatusIcon status={c.status} />
            <div><div style={{ fontWeight: 600 }}>{c.label}</div><div className="muted" style={{ fontSize: 13 }}><Worded text={c.note} segs={notes?.[i]} /></div></div>
          </div>
        ))}
      </section>

      <LikeThis report={report} />

      <TwoEngines report={report} />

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
