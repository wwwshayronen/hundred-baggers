import type { Report } from '@hb/shared';
import { Paragraphs } from './StoryTab.tsx';

export function DeepDivesTab({ report }: { report: Report }) {
  return (
    <>
      {report.chapters.length === 1 && (
        <div className="card tight muted" style={{ fontSize: 14 }}>
          Not sure yet? Tap <b style={{ color: 'var(--text)' }}>Keep researching</b> and tomorrow Claude digs into a new angle of {report.ticker} — management, competitors, the bear case, valuation — instead of picking a new stock.
        </div>
      )}
      <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[...report.chapters].reverse().map((c) => (
          <li key={c.day} className="card rise">
            <div className="spread" style={{ marginBottom: 6 }}>
              <span className="eyebrow">Day {c.day} · {c.date}</span>
              {c.scoreChange !== 0 && (
                <span className={`chip ${c.scoreChange > 0 ? 'good' : 'bad'}`}>Score {c.scoreChange > 0 ? '+' : ''}{c.scoreChange}</span>
              )}
            </div>
            <h3 className="title-m" style={{ marginBottom: 8 }}>{c.title}</h3>
            <Paragraphs text={c.body} />
            {c.findings.length > 0 && (
              <ul style={{ margin: '12px 0 0', paddingLeft: 18 }} className="body">
                {c.findings.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <section className="card">
        <h3 className="title-m" style={{ marginBottom: 8 }}>Sources</h3>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {report.sources.map((s) => (
            <li key={s.url} style={{ marginBottom: 6 }}>
              <a href={s.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>{s.title}</a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
