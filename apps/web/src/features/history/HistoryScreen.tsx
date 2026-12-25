import { useMemo, useState } from 'react';
import type { ReportStatus } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import type { ReportSummary } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { relativeDay } from '../../lib/format.ts';
import {
  FILTER_HELP, HISTORY_FILTERS, countByFilter, fitBand, listOf, visibleReports,
  type HistoryFilter, type HistorySort,
} from '../../lib/history.ts';
import { waitingPicks, walkMinutes } from '../../lib/undecided.ts';
import { callReason, soldShort } from '../../lib/sellCheck.ts';
import { findTip, isNewAnswer, tipName, tipsLine } from '../../lib/yourTips.ts';
import { lookBackLine, lookedBackText, reviewFor, type LookReview } from '../../lib/lookBack.ts';
import { useLookBack } from '../lookback/useLookBack.ts';
import { fileCount } from '../../lib/stockFile.ts';
import { FitGuideSheet } from '../report/FitGuide.tsx';
import { useTalks } from '../share/useTalks.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Segmented } from '../../ui/Segmented.tsx';

const STATUS_CHIP: Record<ReportStatus, [string, string]> = {
  new: ['Undecided', 'ok'], researching: ['Researching', 'ok'], added: ['Bought', 'good'], watchlist: ['Watchlist', ''], passed: ['Passed', ''],
};

const NO_REPORTS: ReportSummary[] = [];

const researchedWhen = (iso: string) => {
  const d = relativeDay(iso);
  return d === 'Today' || d === 'Yesterday' ? d.toLowerCase() : `on ${d}`;
};

export function HistoryScreen() {
  const { data: loaded, loading, error, reload } = useResource('reports', api.reports);
  const data = loaded ?? NO_REPORTS;
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [sort, setSort] = useState<HistorySort>('newest');
  const [q, setQ] = useState('');
  const [guide, setGuide] = useState(false);
  const counts = useMemo(() => countByFilter(data), [data]);
  const waiting = useMemo(() => waitingPicks(data).length, [data]);
  const lookState = useLookBack();
  const look = !loading && lookState?.calls.length ? { due: lookState.due.length, next: lookState.next } : null;
  // "Looked back 3 weeks ago · still holds" on the rows you've looked back at (that exact call, not an older one).
  const looked = useMemo(() => {
    const m = new Map<string, LookReview>();
    for (const c of lookState?.calls ?? []) { const r = reviewFor(lookState!.log, c); if (r) m.set(c.id, r); }
    return m;
  }, [lookState]);
  const list = useMemo(() => visibleReports(data, filter, q, sort), [data, filter, q, sort]);
  const help = FILTER_HELP[filter];
  const { data: tips } = useResource('tips', api.tips);
  const talks = useTalks();
  const { data: holdings } = useResource('portfolio', api.portfolio);
  // "7 moments in your file" on rows you've done something with (the same count the report's file shows).
  const files = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of data) {
      const holding = holdings?.find((h) => h.reportId === r.id) ?? null;
      const n = fileCount({ report: r, holding, review: lookState?.log.reviews[r.id] ?? null, tips: tips ?? [], talks: talks?.[r.id]?.talks, days: r.days });
      if (n) m.set(r.id, n);
    }
    return m;
  }, [data, holdings, lookState, tips, talks]);
  const askedTip = q.trim() && list.length === 0 && !loading ? findTip(q, tips ?? []) : undefined;

  if (!loaded && error) return (
    <main className="screen">
      <header>
        <div className="eyebrow">Every company researched for you</div>
        <h1 className="title-xl">History</h1>
      </header>
      <LoadError what="your history" error={error} onRetry={reload} safe="All your research and choices are safe" />
    </main>
  );

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">{loaded ? `${data.length} ${data.length === 1 ? 'company' : 'companies'} researched` : 'Every company researched for you'}</div>
          <h1 className="title-xl">History</h1>
        </div>
        <button className="fit-info-btn" onClick={() => setGuide(true)} aria-haspopup="dialog">
          <Icon name="info" size={16} /> What’s the 100× fit?
        </button>
      </header>

      {(filter === 'all' || filter === 'new') && waiting > 0 && (
        <a className="card history-waiting" href={href({ name: 'undecided' })}>
          <span className="history-waiting-icon" aria-hidden><Icon name="bell" size={18} /></span>
          <span style={{ flex: 1 }}>
            <b>{waiting} earlier pick{waiting > 1 ? 's' : ''} still waiting on your call</b>
            <span className="muted" style={{ display: 'block', fontSize: 13 }}>Go through {waiting > 1 ? 'them one by one' : 'it'} · {walkMinutes(waiting)}</span>
          </span>
          <Icon name="chevron" size={16} />
        </a>
      )}

      <div className="field" style={{ position: 'relative' }}>
        <label htmlFor="search" className="sr-only">Search</label>
        <span style={{ position: 'absolute', left: 14, top: 14, color: 'var(--faint)' }}><Icon name="search" size={18} /></span>
        <input id="search" type="search" className="input" style={{ paddingLeft: 42 }} placeholder="Search name, ticker or what they do" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {data.length > 2 && (
        <a className="sell-link history-find" href={href({ name: 'find' })}>
          <span className="tip-entry-icon" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}><b>Find by what matters to you</b><span className="faint">Growing, hard to copy, easy to buy — pick yours</span></span>
          <Icon name="chevron" size={16} />
        </a>
      )}
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Show">
        {HISTORY_FILTERS.filter((f) => f.value !== 'more' || counts.more > 0 || filter === 'more').map((f) => (
          <button key={f.value} className="chip select" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
            {f.label}<span className="chip-count num"><span className="sr-only">, </span>{counts[f.value]}</span>
          </button>
        ))}
      </div>

      <div className="history-bar">
        <p className="muted" style={{ fontSize: 13, margin: 0, flex: 1 }}>{help.help}</p>

        <Segmented label="Sort by" value={sort} onChange={setSort} options={[
          { value: 'newest', label: 'Newest' },
          { value: 'fit', label: 'Best fit' },
        ]} />
      </div>

      <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }} aria-live="polite">
        {loading && <div className="skeleton" style={{ height: 240, margin: '12px 0' }} />}
        {!loading && list.length === 0 && (
          <div style={{ padding: '18px 0' }}>
            <p className="muted">{q ? `No companies match “${q}”.` : help.empty}</p>
            {askedTip ? (
              <a className="history-tip-link" href={href({ name: 'tips', key: askedTip.key })}>
                {askedTip.answer ? `You asked Claude about ${tipName(askedTip)} — see the answer` : `Claude is looking into ${askedTip.query} — see your tips`} <Icon name="chevron" size={14} />
              </a>
            ) : q.trim() && filter === 'all' && (
              <a className="history-tip-link" href={href({ name: 'tip', q: q.trim() })}>Heard about “{q.trim()}” somewhere? Check the tip <Icon name="chevron" size={14} /></a>
            )}
          </div>
        )}
        <div className="list">
          {list.map((r) => {
            const [label, tone] = listOf(r) === 'more' ? ['More ideas', '']
              : r.status === 'new' && relativeDay(r.createdAt) === 'Today' ? ['New', 'good']
              : r.sold && r.status !== 'added' ? ['Sold', 'sold'] : STATUS_CHIP[r.status];
            const band = fitBand(r.fitScore);
            const why = r.decisionNote && (r.status === 'watchlist' || r.status === 'passed') ? callReason(r) : null;
            const dives = r.days > 1 ? ` · ${r.days - 1} deep dive${r.days > 2 ? 's' : ''}` : '';
            return (
              <a key={r.id} className="list-item history-item" href={href({ name: 'report', id: r.id })}>
                <span className="avatar">{r.ticker.slice(0, 4)}</span>
                <span className="history-body">
                  <span className="history-top">
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="row" style={{ gap: 8 }}>
                        <b>{r.ticker}</b>
                        <span className={`chip ${tone}`} style={{ padding: '2px 8px', fontSize: 11 }}>{label}</span>
                      </span>
                      <span className="history-name">{r.name}</span>
                    </span>
                    <span className="history-fit" aria-label={`100× fit ${r.fitScore.toFixed(1)} out of 10, ${band.word.toLowerCase()}`}>
                      <b className={`num ${band.tone}`}>{r.fitScore.toFixed(1)}</b>
                      <span className="faint">{band.word}</span>
                    </span>
                  </span>
                  {/* Once you've said why, your reason tells you more than the pitch: the pitch gets one line. */}
                  {r.oneLiner && <span className={`history-line muted${why ? ' one' : ''}`}>{r.oneLiner}</span>}
                  {why && <span className="history-reason"><span className="sr-only">{why.label}: </span>{why.text}</span>}
                  {looked.has(r.id) && <span className={`history-looked tone-${looked.get(r.id)!.verdict}`}>{lookedBackText(looked.get(r.id)!)}</span>}
                  <span className="faint history-meta">
                    {r.sold && r.status !== 'added' ? `${soldShort(r.sold)} · researched ${researchedWhen(r.createdAt)}` : `${relativeDay(r.createdAt)}${dives}`}
                    {files.has(r.id) && <> · <span className="history-file">{files.get(r.id)} moments in your file</span></>}
                  </span>
                </span>
              </a>
            );
          })}
        </div>
      </section>

      <FitGuideSheet open={guide} onClose={() => setGuide(false)} scores={data.map((r) => r.fitScore)} />

      {look && (
        <a className="sell-link" href={href({ name: 'lookback' })}>
          <span className="tip-entry-icon" aria-hidden="true"><Icon name="calendar" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}><b>Look back on your calls</b><span className="faint">{lookBackLine(look.due, look.next)}</span></span>
          {look.due > 0 && <span className="chip ok" aria-hidden="true">{look.due} ready</span>}
          <Icon name="chevron" size={16} />
        </a>
      )}
      {!(q.trim() && filter === 'all' && !loading && list.length === 0) && <a className="sell-link" href={href({ name: 'tip' })}>
        <span className="tip-entry-icon" aria-hidden="true"><Icon name="question" size={18} /></span>
        <span style={{ flex: 1, minWidth: 0 }}><b>Heard about a stock?</b><span className="faint">Check a tip before you trust it · 1 min</span></span>
        <Icon name="chevron" size={16} />
      </a>}
      {!!tips?.length && (
        <a className="sell-link" href={href({ name: 'tips' })}>
          <span className="tip-entry-icon" aria-hidden="true"><Icon name="layers" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}><b>Your tips</b><span className="faint">{tipsLine(tips)}</span></span>
          {tips.some(isNewAnswer) && <span className="tips-new" aria-hidden="true">New</span>}
          <Icon name="chevron" size={16} />
        </a>
      )}
    </main>
  );
}
