import { useState } from 'react';
import type { Metric, Report } from '@hb/shared';
import { FiveAnswers } from './FiveAnswers.tsx';
import { localMoney } from '../../lib/localMoney.ts';
import { MoneyNote } from './MoneyNote.tsx';
import { MetricSheet } from './MetricSheet.tsx';
import { SectionCard } from './SectionCard.tsx';

/** The five answers first, then each question with its numbers — and its charts, folded until you want them. */
export function NumbersTab({ report }: { report: Report }) {
  const [info, setInfo] = useState<Metric | null>(null);
  const local = localMoney(report);
  return (
    <>
      <FiveAnswers sections={report.sections} />
      <MoneyNote report={report} />
      <p className="muted" style={{ fontSize: 13 }}>Tap any number to learn what it means — and what it means for {report.ticker}.</p>
      {report.sections.map((s) => <SectionCard key={s.id} section={s} ticker={report.ticker} local={local} onInfo={setInfo} />)}
      <MetricSheet metric={info} ticker={report.ticker} local={local} onClose={() => setInfo(null)} />
    </>
  );
}
