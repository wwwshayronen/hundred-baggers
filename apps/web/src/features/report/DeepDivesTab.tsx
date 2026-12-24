import type { Report } from '@hb/shared';
import { ANGLES, anglesCovered, changeWords, journeySummary, scoreJourney, shortDate } from '../../lib/deepDives.ts';
import { answeredQuestion, questionText, readyReason } from '../../lib/digQuestion.ts';
import { Icon } from '../../ui/Icon.tsx';
import { ListenDive } from '../listen/Listen.tsx';
import { DiveAnswer } from './DiveAnswer.tsx';
import { SourceList } from './ResearchTrust.tsx';
import { Paragraphs } from './StoryTab.tsx';

function AngleChips({ report }: { report: Report }) {
  const { covered, open } = anglesCovered(report.chapters);
  return (
    <div className="dive-angles">
      {covered.map((a) => (
        <span key={a.key} className="chip good"><Icon name="check" size={13} strokeWidth={2.4} /> {a.label}</span>
      ))}
      {open.map((a) => <span key={a.key} className="chip">{a.label}</span>)}
    </div>
  );
}

function Journey({ report }: { report: Report }) {
  const steps = scoreJourney(report);
  const covered = anglesCovered(report.chapters).covered.length;
  return (
    <section className="card rise" aria-labelledby="dive-journey-title">
      <h3 id="dive-journey-title" className="title-m" style={{ marginBottom: 2 }}>How the research has moved</h3>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>{journeySummary(report)}</p>
      <ol className="dive-journey" aria-label="100× fit score after each day">
        {steps.map((s, i) => {
          const w = changeWords(s.change);
          return (
            <li key={s.day} className="dive-step">
              <span className={`dive-step-score num ${i === steps.length - 1 ? 'now' : ''}`}>{s.scoreAfter.toFixed(1)}</span>
              <span className="dive-step-label">{i === 0 ? 'First pick' : `Day ${s.day}`}</span>
              {i > 0 && <span className={`dive-step-change ${w.tone}`}>{s.change > 0 ? '+' : s.change < 0 ? '−' : '±'}{Math.abs(s.change).toFixed(1)}</span>}
            </li>
          );
        })}
      </ol>
      <h4 className="eyebrow" style={{ margin: '16px 0 8px' }}>Angles looked at · {covered} of {ANGLES.length}</h4>
      <AngleChips report={report} />
    </section>
  );
}

export function DeepDivesTab({ report }: { report: Report }) {
  const dives = report.chapters.length - 1;
  const ready = readyReason(report);
  const answered = answeredQuestion(report);
  return (
    <>
      {dives === 0 && (
        <section className="card tight">
          <p className="muted" style={{ fontSize: 14, marginBottom: 10 }}>
            Not sure yet? Tap <b style={{ color: 'var(--text)' }}>Not sure yet — keep researching</b> and Claude digs into a new angle of {report.ticker} every day, instead of picking new stocks, until you decide. Each deep dive can move the 100× fit score up or down.
          </p>
          <h4 className="eyebrow" style={{ marginBottom: 8 }}>Angles a deep dive can take</h4>
          <AngleChips report={report} />
        </section>
      )}
      {dives > 0 && <Journey report={report} />}
      {ready && (
        <section className="card tight dive-ready" aria-labelledby="dive-ready-title">
          <h3 id="dive-ready-title" className="title-m" style={{ marginBottom: 4 }}>Ready to decide?</h3>
          {ready === 'answered' && answered
            ? <p className="body" style={{ fontSize: 14 }}>
                Claude answered your question — <b>{questionText(answered.question, report.mustGoRight)}</b> If that was what held you back, you may have what you need. <b>Watchlist</b> is a fine answer too.
              </p>
            : <p className="body" style={{ fontSize: 14 }}>
                Claude has dug into {report.ticker} {dives} times. More research rarely removes every doubt — if your big questions are answered, make your call. <b>Watchlist</b> is a fine answer too.
              </p>}
          <button className="btn small" style={{ marginTop: 10 }} onClick={() => document.getElementById('your-call')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })}>
            Make your call <Icon name="chevron" size={16} />
          </button>
        </section>
      )}
      <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[...report.chapters].reverse().map((c) => {
          const w = changeWords(c.scoreChange);
          const first = c.day === 1;
          return (
            <li key={c.day} className="card rise" data-spot={`day-${c.day}`}>
              <div className="spread" style={{ marginBottom: 6, gap: 8 }}>
                <span className="eyebrow">{first ? 'The original pick' : `Deep dive · day ${c.day}`} · {shortDate(c.date)}</span>
                {!first && <span className={`chip ${w.tone === 'neutral' ? '' : w.tone}`} style={{ whiteSpace: 'nowrap' }}>{w.text}</span>}
              </div>
              <h3 className="title-m" style={{ marginBottom: 8 }}>{c.title}</h3>
              {!first && <ListenDive report={report} dive={c} />}
              <DiveAnswer chapter={c} asked={answered?.chapter.day === c.day} goals={report.mustGoRight} />
              <Paragraphs text={c.body} />
              {c.findings.length > 0 && (
                <>
                  <h4 className="eyebrow" style={{ margin: '14px 0 2px' }}>What Claude found</h4>
                  {c.findings.map((f, i) => (
                    <div key={i} className="check">
                      <span className="check-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}><Icon name="search" size={14} strokeWidth={2.2} /></span>
                      <p>{f}</p>
                    </div>
                  ))}
                </>
              )}
            </li>
          );
        })}
      </ol>
      <section className="card">
        <h3 className="title-m" style={{ marginBottom: 2 }}>Sources · {report.sources.length}</h3>
        <SourceList sources={report.sources} />
      </section>
    </>
  );
}
