import type { Report } from '@hb/shared';
import { invalidate, useDemo } from '../../api/index.ts';
import { demoAnswerTomorrow } from '../../api/demoApi.ts';
import { href } from '../../app/router.ts';
import { changeWords } from '../../lib/deepDives.ts';
import { answeredQuestion, pendingQuestion, questionText } from '../../lib/digQuestion.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlainWordsProvider } from '../../ui/PlainWords.tsx';
import { DiveAnswer } from '../report/DiveAnswer.tsx';
import { ListenDive } from '../listen/Listen.tsx';
import { Paragraphs } from '../report/StoryTab.tsx';

/**
 * A stock you asked Claude to keep researching, on Today: the newest deep dive (leading with its short answer —
 * "You asked" when it answered your question), or what's coming tomorrow.
 */
export function DeepDiveCard({ report: d }: { report: Report }) {
  const demo = useDemo();
  const last = d.chapters[d.chapters.length - 1]!;
  const fresh = d.chapters.length > 1;
  const answered = answeredQuestion(d);
  const yours = answered?.chapter.day === last.day;
  const pending = pendingQuestion(d);

  const skipToTomorrow = () => { if (demoAnswerTomorrow(d.id)) invalidate('today', 'reports', `report:${d.id}`); };

  return (
    <PlainWordsProvider reportId={d.id} ticker={d.ticker} where={`${d.ticker}’s deep dive`}>
    <section className="card rise">
      <div className="spread" style={{ marginBottom: 6 }}>
        <span className="eyebrow" style={{ color: 'var(--accent)' }}>{fresh ? `Deep dive · day ${last.day}` : 'Researching'} · {d.ticker}</span>
        <span className="row" style={{ gap: 6 }}>
          {fresh && last.scoreChange !== 0 && <span className={`chip ${last.scoreChange > 0 ? 'good' : 'bad'}`}>{changeWords(last.scoreChange).text}</span>}
          <span className="num muted" style={{ fontSize: 13 }}>fit {d.fitScore.toFixed(1)}</span>
        </span>
      </div>
      <h2 className="title-m" style={{ marginBottom: 8 }}>{fresh ? last.title : `Claude is digging deeper into ${d.name}`}</h2>
      {fresh
        ? <>
            <ListenDive report={d} dive={last} />
            <DiveAnswer chapter={last} asked={yours} goals={d.mustGoRight} />
            <Paragraphs text={last.body.split(/\n\s*\n/).slice(0, last.answer ? 1 : 2).join('\n\n')} />
          </>
        : <p className="body">{pending ? <>Your question: <b>{questionText(pending, d.mustGoRight)}</b> The answer arrives with tomorrow’s 9:00 research.</> : 'The next chapter arrives with tomorrow’s 9:00 research.'}</p>}
      {yours
        ? <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <a href={href({ name: 'report', id: d.id, tab: 'dives', focus: ['call'] })} className="btn small primary">Make your call <Icon name="chevron" size={16} /></a>
            <a href={href({ name: 'report', id: d.id, tab: 'dives', focus: [`day-${last.day}`] })} className="btn small ghost">Read it all</a>
          </div>
        : <a href={href({ name: 'report', id: d.id })} className="btn small" style={{ marginTop: 12 }}>Open {d.ticker}</a>}
      {demo && (!fresh || !!pending) && (
        <button className="btn ghost small demo-skip" onClick={skipToTomorrow}>
          <Icon name="calendar" size={16} /> Demo: skip to tomorrow’s deep dive
        </button>
      )}
    </section>
    </PlainWordsProvider>
  );
}
