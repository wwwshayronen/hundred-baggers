import type { MetricKey, Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { formatValue } from '../../lib/format.ts';
import { biggestRisk, priceCaption, quickRead, quickReadHeadline } from '../../lib/todayGlance.ts';
import { changeWords } from '../../lib/deepDives.ts';
import { pendingQuestion, questionText } from '../../lib/digQuestion.ts';
import { DiveAnswer } from '../report/DiveAnswer.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { ScoreRing } from '../../ui/ScoreRing.tsx';
import { WhatTheyDo } from '../../ui/WhatTheyDo.tsx';
import { DecisionBar } from '../decide/DecisionBar.tsx';
import { CopyOverviewButton } from '../report/ReportScreen.tsx';
import { Paragraphs } from '../report/StoryTab.tsx';
import { NextLessonCard } from '../learn/NextLessonCard.tsx';
import { NotifyPrompt } from './NotifyPrompt.tsx';

const KEY_STATS: MetricKey[] = ['marketCap', 'revenueGrowth', 'roic'];

function metric(report: Report, key: MetricKey) {
  return report.sections.flatMap((s) => s.metrics).find((m) => m.key === key);
}

function PriceSpark({ report }: { report: Report }) {
  const v = report.priceHistory.map((p) => p.value);
  if (v.length < 2) return null;
  const min = Math.min(...v), max = Math.max(...v);
  const pts = v.map((y, i) => `${(i / (v.length - 1)) * 300},${70 - ((y - min) / (max - min || 1)) * 62}`);
  const line = `M${pts.join(' L')}`;
  return (
    <svg viewBox="0 0 300 74" preserveAspectRatio="none" style={{ width: '100%', height: 74 }} aria-hidden="true">
      <defs>
        <linearGradient id="todayFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L300,74 L0,74 Z`} fill="url(#todayFill)" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" className="draw" strokeDasharray="2000" />
    </svg>
  );
}

function PriceCaption({ report }: { report: Report }) {
  const c = priceCaption(report.priceHistory);
  if (!c) return null;
  return <p className="faint today-price-cap">{c.text}</p>;
}

/** The five questions and the first risk, so the upbeat one-liner never stands alone. */
function QuickRead({ report }: { report: Report }) {
  const rows = quickRead(report);
  const risk = biggestRisk(report);
  const more = report.bear.filter((b) => b.trim()).length - 1;
  if (!rows.length && !risk) return null;
  return (
    <div className="glance">
      {rows.length > 0 && (
        <>
          <div className="spread" style={{ alignItems: 'baseline', gap: 8 }}>
            <h3 id="glance-head" className="eyebrow" style={{ margin: 0 }}>At a glance</h3>
            <span className="faint" style={{ fontSize: 12 }}>the 5 questions</span>
          </div>
          <p className="glance-head">{quickReadHeadline(rows)}</p>
          <ul className="glance-list">
            {rows.map((r) => (
              <li key={r.id}>
                <span>{r.label}</span>
                <span className={`cmp-grade ${r.grade}`}><span className="dot" />{r.gradeText}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {risk && (
        <div className="glance-risk">
          <span className="glance-risk-icon" aria-hidden="true"><Icon name="x" size={14} strokeWidth={2.6} /></span>
          <div>
            <div className="glance-risk-label">Why it could fail</div>
            <div>{risk}{more > 0 && <span className="faint"> · +{more} more in Risks</span>}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export function TodayScreen() {
  const { data, loading } = useResource('today', api.today);
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });


  if (loading) return <main className="screen"><div className="skeleton" style={{ height: 60 }} /><div className="skeleton" style={{ height: 420 }} /></main>;

  const report = data?.report;
  const dives = data?.deepDives ?? [];
  const passes = report?.checklist.filter((c) => c.status === 'pass').length ?? 0;

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">{date}</div>
          <h1 className="title-xl">Today’s pick</h1>
        </div>
        {report && <CopyOverviewButton report={report} />}
      </header>

      {!report && (
        <section className="card hero stack" style={{ alignItems: 'flex-start' }}>
          <Icon name="sparkle" size={28} />
          <h2 className="title-l">Your first research arrives at 9:00</h2>
          <p className="body">Every morning Claude studies one small company that could grow 100× and explains it in plain language.</p>
        </section>
      )}

      {report && (
        <>
          <a href={href({ name: 'report', id: report.id })} className="card hero rise" style={{ display: 'block' }}>
            <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 10 }}>
                  <span className="avatar">{report.ticker.slice(0, 4)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="title-l">{report.ticker}</div>
                    <div className="muted" style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{report.name}</div>
                  </div>
                </div>
              </div>
              <ScoreRing score={report.fitScore} />
            </div>
            {report.whatTheyDo && <div style={{ marginTop: 14 }}><WhatTheyDo text={report.whatTheyDo} /></div>}
            <p style={{ fontSize: 17, fontWeight: 500, margin: '14px 0 6px' }}>{report.oneLiner}</p>
            <PriceSpark report={report} />
            <PriceCaption report={report} />
            <div className="metric-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 8 }}>
              {KEY_STATS.map((k) => {
                const m = metric(report, k);
                return (
                  <div key={k}>
                    <div className="faint" style={{ fontSize: 11 }}>{m?.label}</div>
                    <div className={`num ${m?.grade ?? ''}`} style={{ fontWeight: 700, fontSize: 17 }}>{m ? formatValue(m.value, m.unit) : '—'}</div>
                  </div>
                );
              })}
            </div>
            <QuickRead report={report} />
            <div className="spread" style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
              <span className="muted" style={{ fontSize: 13 }}>Passes {passes} of {report.checklist.length} 100-bagger checks</span>
              <span className="row" style={{ gap: 4, color: 'var(--accent)', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}>Full research <Icon name="chevron" size={16} /></span>
            </div>
          </a>


          <section className="card rise">
            <h2 className="title-m" style={{ marginBottom: 4 }}>Your call</h2>
            <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>{data!.portfolioCount} of 10 slots filled</p>
            <DecisionBar report={report} />
          </section>
        </>
      )}

      {dives.map((d) => {
        const last = d.chapters[d.chapters.length - 1]!;
        const fresh = d.chapters.length > 1;
        return (
          <section key={d.id} className="card rise">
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
                  <DiveAnswer chapter={last} />
                  <Paragraphs text={last.body.split(/\n\s*\n/).slice(0, last.answer ? 1 : 2).join('\n\n')} />
                </>
              : <p className="body">{pendingQuestion(d) ? <>Your question: <b>{questionText(pendingQuestion(d))}</b> The answer arrives with tomorrow’s 9:00 research.</> : 'The next chapter arrives with tomorrow’s 9:00 research.'}</p>}
            <a href={href({ name: 'report', id: d.id })} className="btn small" style={{ marginTop: 12 }}>Open {d.ticker}</a>
          </section>
        );
      })}

      <NextLessonCard />

      <NotifyPrompt compact />
    </main>
  );
}
