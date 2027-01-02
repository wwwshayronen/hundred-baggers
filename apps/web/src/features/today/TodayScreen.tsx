import { useMemo } from 'react';
import type { MetricKey, Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { formatValue } from '../../lib/format.ts';
import { biggestRisk, priceCaption, quickRead, quickReadHeadline } from '../../lib/todayGlance.ts';
import { localMoney, moneyLine } from '../../lib/localMoney.ts';
import { answeredQuestion } from '../../lib/digQuestion.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { matchPicks, rowSentence, traitFacts } from '../../lib/findTraits.ts';
import { useLookFor } from '../../lib/lookFor.ts';
import { TraitMarks } from '../find/TraitMarks.tsx';
import { FitButton } from '../report/FitSheet.tsx';
import { MoneyLine } from '../report/MoneyNote.tsx';
import { EngineSumLine } from '../report/EngineSum.tsx';
import { WhatTheyDo } from '../../ui/WhatTheyDo.tsx';
import { DecisionBar } from '../decide/DecisionBar.tsx';
import { SecondOpinions, TalkFirst } from '../share/SecondOpinions.tsx';
import { Listen } from '../listen/Listen.tsx';
import { NotifyPrompt } from './NotifyPrompt.tsx';
import { DeepDiveCard } from './DeepDiveCard.tsx';
import { ForYou } from './ForYou.tsx';
import { useDay } from './useDay.ts';
import { SinceVisit, useSinceVisit } from './SinceVisit.tsx';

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

const pitch = (r: Report) => [r.whatTheyDo ?? '', r.oneLiner];

/** The five questions and the first risk, so the upbeat one-liner never stands alone. */
function QuickRead({ report }: { report: Report }) {
  const rows = quickRead(report);
  const risk = biggestRisk(report);
  // The note on pounds or euros sits by the first amount: up in the pitch, or else here.
  const noted = moneyLine(pitch(report), localMoney(report)) !== null;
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
            {!noted && <MoneyLine named report={report} texts={[risk]} />}
          </div>
        </div>
      )}
    </div>
  );
}

/** How today's pick matches what you look for (saved on Find). Nothing until you've chosen. */
function PickMatch({ report }: { report: Report }) {
  const mine = useLookFor().traits;
  const match = useMemo(() => matchPicks(traitFacts(report), mine), [report, mine]);
  if (!match) return null;
  return (
    <div className="pick-match">
      <div className="eyebrow">What you look for</div>
      <p className="pick-match-line">{match.line}</p>
      <TraitMarks has={match.has} />
      <span className="sr-only">{rowSentence({ item: null, ...match })}</span>
    </div>
  );
}

function YourCall({ report, filled, title, answerAbove }: { report: Report; filled: number; title: string; answerAbove?: boolean }) {
  return (
    <section className="card rise">
      <h2 className="title-m" style={{ marginBottom: 4 }}>{title}</h2>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>{filled} of 10 slots filled</p>
      <SecondOpinions report={report} />
      <DecisionBar report={report} answerAbove={answerAbove} />
      <TalkFirst report={report} />
    </section>
  );
}

/** Today's corner: the course and what any money word means. Here every day, also before the first research arrives. */
const LearnLink = () => (
  <a className="btn small today-learn" href={href({ name: 'learn' })}><Icon name="book" size={16} /> Learn</a>
);

export function TodayScreen() {
  const { data, loading, error, reload } = useResource('today', api.today);
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  // Kept here so For you can leave out what "Since your last visit" already lists.
  const day = useDay(data);
  const since = useSinceVisit(data?.report?.id, day?.leadIds);

  if (loading || (data && !since.place)) return <main className="screen"><div className="skeleton" style={{ height: 60 }} /><div className="skeleton" style={{ height: 420 }} /></main>;

  // Couldn't load is not "no research yet": say so, and don't offer anything built on missing data.
  if (!data || !day) return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">{date}</div>
          <h1 className="title-xl">Today</h1>
        </div>
        <LearnLink />
      </header>
      <LoadError what="today’s research" error={error!} onRetry={reload} safe="Your picks and choices are safe" />
    </main>
  );

  const { report, deepDives, portfolioCount } = data;
  const leads = deepDives.filter((d) => day.leadIds.includes(d.id));
  const others = deepDives.filter((d) => !day.leadIds.includes(d.id));
  const only = leads.length === 1 ? leads[0]! : null; // one stock leads: your call on it fits right here
  const passes = report?.checklist.filter((c) => c.status === 'pass').length ?? 0;

  // Not ready in time: it goes under what you're reading instead of pushing it down.
  const late = since.place === 'below' && <SinceVisit state={since} />;

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">{date}</div>
          <h1 className="title-xl">{day.heading}</h1>
        </div>
        <LearnLink />
      </header>
      {day.note && <p className="day-note">{day.note}</p>}

      {since.place === 'above' && <SinceVisit state={since} />}

      {day.lead === 'first' && (
        <section className="card hero stack" style={{ alignItems: 'flex-start' }}>
          <Icon name="sparkle" size={28} />
          <h2 className="title-l">Your first research arrives {day.next}</h2>
          <p className="body">Every morning Claude studies one small company that could grow 100× and explains it in plain language.</p>
        </section>
      )}

      {day.lead === 'none' && (
        <section className="card stack" style={{ alignItems: 'flex-start' }}>
          <h2 className="title-m">Nothing new to read right now</h2>
          <p className="body">Everything Claude has researched for you is in History.</p>
          <a className="btn small" href={href({ name: 'history' })}>Open History <Icon name="chevron" size={16} /></a>
        </section>
      )}

      {leads.map((d) => <DeepDiveCard key={d.id} report={d} next={day.next} lead={!!only} />)}
      {only && <YourCall report={only} filled={portfolioCount} title={`Your call on ${only.ticker}`} answerAbove={answeredQuestion(only)?.chapter === only.chapters.at(-1)} />}
      {!report && late}

      {report && (
        <>
          {/* The card is one link to the research; the fit ring sits on top of it as its own button (no button inside a link). */}
          <div className="pick-wrap">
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
              <span className="pick-fit-space" aria-hidden="true" />
            </div>
            {report.whatTheyDo && <div style={{ marginTop: 14 }}><WhatTheyDo text={report.whatTheyDo} /></div>}
            <EngineSumLine report={report} />
            <p style={{ fontSize: 17, fontWeight: 500, margin: '14px 0 6px' }}>{report.oneLiner}</p>
            <MoneyLine named report={report} texts={pitch(report)} />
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
            <PickMatch report={report} />
            <div className="spread" style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
              <span className="muted" style={{ fontSize: 13 }}>Passes {passes} of {report.checklist.length} 100-bagger checks</span>
              <span className="row" style={{ gap: 4, color: 'var(--accent)', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}>Full research <Icon name="chevron" size={16} /></span>
            </div>
          </a>
          <FitButton report={report} className="pick-fit rise" />
          </div>

          {late}

          <Listen report={report} />

          <YourCall report={report} filled={portfolioCount} title="Your call" />
        </>
      )}

      {others.map((d) => <DeepDiveCard key={d.id} report={d} next={day.next} />)}

      <ForYou report={report ?? undefined} owned={portfolioCount} listedAbove={since.listed} />

      <NotifyPrompt compact />

      <a className="sell-link today-tip" href={href({ name: 'tip' })}>
        <span className="tip-entry-icon" aria-hidden="true"><Icon name="question" size={18} /></span>
        <span style={{ flex: 1, minWidth: 0 }}><b>Heard about a stock somewhere else?</b><span className="faint">Check the tip before you trust it · 1 min</span></span>
        <Icon name="chevron" size={16} />
      </a>
    </main>
  );
}
