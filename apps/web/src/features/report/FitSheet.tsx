import { useState } from 'react';
import type { Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { FIT_BANDS, changeSource, fitAsOf, fitBand, fitChanges, fitDrivers, fitLabel, fitMove, fitPct, fitRank, type FitChange, type FitDriver } from '../../lib/fitExplain.ts';
import { engineField, engineSum } from '../../lib/twinEngines.ts';
import { EngineSumBar } from './EngineSum.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { ScoreRing } from '../../ui/ScoreRing.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

/** How many lifts / holds show before "Show n more". */
const PREVIEW = 3;

/** The 100× fit ring as a button: tap for what the number means and what it rests on. */
export function FitButton({ report, startOpen = false, className = '' }: { report: Report; startOpen?: boolean; className?: string }) {
  // Arriving from a link that asks for it (#/report/<id>?focus=fit — from My 10, History…) opens the sheet straight away.
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <button className={`fit-btn ${className}`.trim()} data-spot="fit-score" onClick={() => setOpen(true)} aria-label={fitLabel(report.fitScore)} aria-haspopup="dialog">
        <ScoreRing score={report.fitScore} />
        <span className="fit-btn-hint" aria-hidden="true"><Icon name="info" size={12} />What it means</span>
      </button>
      <FitSheet report={report} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function DriverList({ title, items, reportId, tone, empty }: { title: string; items: FitDriver[]; reportId: string; tone: 'good' | 'bad'; empty: string }) {
  const [all, setAll] = useState(false);
  // "Show 1 more" costs as much space as the row itself — fold only when it hides two or more.
  const folds = items.length > PREVIEW + 1;
  const shown = all || !folds ? items : items.slice(0, PREVIEW);
  const id = `fit-${tone}`;
  return (
    <section className="stack" style={{ gap: 6 }} aria-labelledby={id}>
      <h3 id={id} className="title-m">
        {title}
        {items.length > 0 && <><span className="faint fit-count" aria-hidden="true"> · {items.length}</span><span className="sr-only">, {items.length} {items.length === 1 ? 'line' : 'lines'}</span></>}
      </h3>
      {items.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>{empty}</p> : (
        <ul className="fit-list" role="list">
          {shown.map((d, i) => (
            <li key={d.key} className={i >= PREVIEW && folds ? 'fit-revealed' : undefined}>
              <a className="fit-row" href={href({ name: 'report', id: reportId, tab: d.tab, focus: [d.focus] })}>
                <span className={`fit-mark ${d.tone}`} aria-hidden="true"><Icon name={d.tone === 'good' ? 'check' : d.tone === 'bad' ? 'x' : 'question'} size={14} /></span>
                <span className="fit-row-text">
                  <span className="fit-row-head"><b>{d.label}</b> <span className={`fit-status ${d.tone}`}>{d.status}</span></span>
                  <span className="fit-row-detail">{d.detail}</span>
                  <span className="sr-only">. See it in the {d.tab === 'story' ? 'checklist' : 'numbers'}.</span>
                </span>
                <Icon name="chevron" size={16} />
              </a>
            </li>
          ))}
        </ul>
      )}
      {folds && (
        <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? 'Show fewer' : `Show ${items.length - PREVIEW} more`}
        </button>
      )}
    </section>
  );
}

/** One side of "What would change it": the research's own lines, each opening its spot. */
function ChangeList({ dir, title, items, reportId }: { dir: 'up' | 'down'; title: string; items: FitChange[]; reportId: string }) {
  const [all, setAll] = useState(false);
  const folds = items.length > PREVIEW + 1;
  const shown = all || !folds ? items : items.slice(0, PREVIEW);
  const id = `fit-${dir}`;
  return (
    <div className="stack" style={{ gap: 4 }}>
      <h4 id={id} className={`fit-change-head ${dir}`}><Icon name={dir} size={14} strokeWidth={2.2} />{title}</h4>
      <p className="faint" style={{ fontSize: 12 }}>{changeSource(items, dir)}</p>
      <ul className="fit-list" role="list" aria-labelledby={id}>
        {shown.map((c, i) => (
          <li key={c.key} className={i >= PREVIEW && folds ? 'fit-revealed' : undefined}>
            <a className="fit-row" href={href({ name: 'report', id: reportId, tab: c.tab, focus: [c.focus] })}>
              <span className="fit-row-text">
                <span className="fit-row-head">{c.text}</span>
                {c.from && <span className="fit-row-detail">{c.from}</span>}
                <span className="sr-only">. See it in the {c.tab === 'story' ? 'checklist' : 'risks'}.</span>
              </span>
              <Icon name="chevron" size={16} />
            </a>
          </li>
        ))}
      </ul>
      {folds && (
        <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? 'Show fewer' : `Show ${items.length - PREVIEW} more`}
        </button>
      )}
    </div>
  );
}

/** Where this score sits on 0–10: the bands, the other companies as faint dots, this one as a marker. */
function FitScale({ score, others, ticker }: { score: number; others: number[]; ticker: string }) {
  const bands = [...FIT_BANDS].reverse();
  const mine = fitBand(score).min;
  return (
    <div className="fit-scale" aria-hidden="true">
      <div className="fit-track">
        {bands.map((b, i) => {
          const end = bands[i + 1]?.min ?? 10;
          return <span key={b.min} className={`fit-zone ${b.tone}${b.min === mine ? ' current' : ''}`} style={{ left: `${fitPct(b.min)}%`, width: `${fitPct(end) - fitPct(b.min)}%` }} />;
        })}
        {others.map((s, i) => <span key={i} className="fit-dot" style={{ left: `${fitPct(s)}%` }} />)}
        <span className="fit-me" style={{ left: `${fitPct(score)}%` }}><span className="fit-me-label">{ticker}</span></span>
      </div>
      <div className="fit-axis num"><span>0</span><span>5</span><span>7</span><span>8</span><span>10</span></div>
    </div>
  );
}

export function FitSheet({ report, open, onClose }: { report: Report; open: boolean; onClose: () => void }) {
  const { data: all } = useResource('reports', api.reports);
  const band = fitBand(report.fitScore);
  const drivers = fitDrivers(report);
  const rank = all ? fitRank(report, all) : null;
  const move = fitMove(report);
  const changes = fitChanges(report);
  const score = report.fitScore.toFixed(1);
  const asOf = fitAsOf(report);
  const sum = engineSum(report);
  const field = sum && all ? engineField(all) : null;

  return (
    <Sheet open={open} onClose={onClose} title={`${report.ticker}’s 100× fit`}>
      {open && (
        <div className="stack" style={{ gap: 20 }}>
          <div className="stack" style={{ gap: 6 }}>
            <div className="fit-head">
              <span className="num" style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em' }}>{score}</span>
              <span className="faint nowrap">out of 10</span>
              <span className={`chip ${band.tone} nowrap`} style={{ marginLeft: 'auto' }}>{band.label}</span>
            </div>
            <p className="body">{band.line}</p>
            <p className={`fit-asof${asOf.stale ? ' stale' : ''}`}>
              <Icon name="calendar" size={12} />
              <span>{asOf.line}{asOf.stale && '. Claude hasn’t looked in a while, so the score may be out of date.'}</span>
            </p>
          </div>

          <div className="card tight fit-what">
            <p>
              Claude’s judgement of how closely {report.ticker} looks like the biggest winners did <i>before</i> they
              grew: small, growing, earning a lot on its money, run by owners, at a sensible price. It’s not a forecast
              and not a price target.
            </p>
          </div>

          <section className="stack" style={{ gap: 8 }} aria-label="Where it sits">
            <FitScale score={report.fitScore} others={rank?.scores ?? []} ticker={report.ticker} />
            <p className="muted" style={{ fontSize: 14 }}>
              {rank ? rank.line : all ? 'Once Claude has researched a few more companies, you’ll see where this one sits among them.' : '\u00a0'}
              {rank && <span className="faint"> Faint dots are the others.</span>}
            </p>
          </section>

          {sum && (
            <section className="stack" style={{ gap: 8 }} aria-labelledby="fit-sum">
              <h3 id="fit-sum" className="title-m">How far its own numbers go</h3>
              <EngineSumBar sum={sum} />
              <p className="body">If Claude’s estimate holds for {sum.years} years, the stock {sum.outcome}. {sum.need}{sum.caution && ` ${sum.caution}`}</p>
              <p className="muted" style={{ fontSize: 14 }}>
                The score asks if it looks like past winners. This asks where its growth and price lead.{field && ` ${field}`}
              </p>
              <a className="btn ghost small" style={{ alignSelf: 'flex-start', minHeight: 44 }} href={href({ name: 'report', id: report.id, tab: 'story', focus: ['engines'] })}>
                Try other numbers <Icon name="chevron" size={14} />
              </a>
            </section>
          )}

          <DriverList title="What lifts it" tone="good" items={drivers.lifts} reportId={report.id}
            empty="Nothing in the checklist or the numbers stands out as strong yet." />
          <DriverList title="What holds it back" tone="bad" items={drivers.holds} reportId={report.id}
            empty="Nothing in the checklist or the numbers is weak or unproven." />

          {move && (
            <section className="stack" style={{ gap: 6 }} aria-labelledby="fit-move">
              <h3 id="fit-move" className="title-m">How it moved</h3>
              <p className="body">{move.line}</p>
              <a className="btn ghost small" style={{ alignSelf: 'flex-start' }} href={href({ name: 'report', id: report.id, tab: 'dives' })}>
                See the deep dives <Icon name="chevron" size={14} />
              </a>
            </section>
          )}

          {(changes.up.length > 0 || changes.down.length > 0) && (
            <section className="stack" style={{ gap: 10 }} aria-labelledby="fit-change">
              <div className="stack" style={{ gap: 2 }}>
                <h3 id="fit-change" className="title-m">What would change it</h3>
                <p className="muted" style={{ fontSize: 14 }}>
                  Claude looks again with every deep dive, and the score moves with what it finds. These come from the research itself — not a forecast.
                </p>
              </div>
              {changes.up.length > 0 && <ChangeList dir="up" title="Could go up if…" items={changes.up} reportId={report.id} />}
              {changes.down.length > 0 && <ChangeList dir="down" title="Could go down if…" items={changes.down} reportId={report.id} />}
            </section>
          )}

          <a className="btn ghost small" style={{ alignSelf: 'flex-start' }} href={href({ name: 'learn', term: 'fit-score' })}>
            The bands, in Investing words <Icon name="chevron" size={14} />
          </a>

          <p className="faint" style={{ fontSize: 12 }}>
            The score is Claude’s overall call, not a sum of the lines above — they are what it rests on, so you can check
            it yourself. A high score is not a reason to buy on its own: it says the profile fits, not that the price will rise.
          </p>
        </div>
      )}
    </Sheet>
  );
}
