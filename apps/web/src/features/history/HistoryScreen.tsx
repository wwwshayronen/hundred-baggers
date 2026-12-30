import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api, onAccountChange, useResource } from '../../api/index.ts';
import type { ReportSummary } from '../../api/types.ts';
import { href, placeKept } from '../../app/router.ts';
import {
  FILTER_HELP, HISTORY_FILTERS, arrange, countByFilter, shortName, visibleReports,
  type HistoryFilter, type HistorySection, type HistorySort,
} from '../../lib/history.ts';
import { readyRows } from '../../lib/historyReady.ts';
import { waitingPicks } from '../../lib/undecided.ts';
import { findTip, isLateTip, isNewAnswer, tipName, tipsLine } from '../../lib/yourTips.ts';
import { lookBackLine, reviewFor, type LookReview } from '../../lib/lookBack.ts';
import { useLookBack } from '../lookback/useLookBack.ts';
import { fileCount } from '../../lib/stockFile.ts';
import { FitGuideSheet } from '../report/FitGuide.tsx';
import { useTalks } from '../share/useTalks.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { FullRow, ShortRow } from './HistoryRows.tsx';
import { ReadyCard, useReadyPlace } from './ReadyCard.tsx';

const NO_REPORTS: ReportSummary[] = [];

interface View { filter: HistoryFilter; sort: HistorySort; q: string; open: string[] }
const FRESH: View = { filter: 'all', sort: 'newest', q: '', open: [] };
/** How you were looking at the list, for when you come back from a report. Opening History from a link starts fresh. */
let lastView: View = FRESH;
onAccountChange(() => { lastView = FRESH; });

export function HistoryScreen() {
  const { data: loaded, loading, error, reload } = useResource('reports', api.reports);
  const data = loaded ?? NO_REPORTS;
  const [view, setView] = useState<View>(() => (placeKept() === null ? FRESH : lastView));
  const { filter, sort, q, open } = view;
  const change = (v: Partial<View>) => setView((was) => ({ ...was, ...v }));
  useEffect(() => { lastView = view; }, [view]);
  const [guide, setGuide] = useState(false);
  const counts = useMemo(() => countByFilter(data), [data]);
  const waiting = useMemo(() => waitingPicks(data).length, [data]);
  const lookState = useLookBack();
  const { data: tips, error: tipsError } = useResource('tips', api.tips);
  // What's new or ready goes above the list; if that takes too long to load, under it, so the list never jumps down.
  const place = useReadyPlace(!!loaded, !!lookState && (!!tips || !!tipsError));
  // After a call in the report the list loads again: go back to your place once it's there.
  const returnTo = useRef(place ? null : placeKept());
  useLayoutEffect(() => {
    if (!place || returnTo.current === null) return;
    window.scrollTo({ top: returnTo.current });
    returnTo.current = null;
  }, [place]);
  const look = !loading && lookState?.calls.length ? { due: lookState.due.length, next: lookState.next } : null;
  // "Looked back 3 weeks ago · still holds" on the rows you've looked back at (that exact call, not an older one).
  const looked = useMemo(() => {
    const m = new Map<string, LookReview>();
    for (const c of lookState?.calls ?? []) { const r = reviewFor(lookState!.log, c); if (r) m.set(c.id, r); }
    return m;
  }, [lookState]);
  const list = useMemo(() => visibleReports(data, filter, q, sort), [data, filter, q, sort]);
  const searching = !!q.trim();
  const sections = useMemo(() => arrange(list, { filter, sort, searching }), [list, filter, sort, searching]);
  const filters = HISTORY_FILTERS.filter((f) => f.value === 'all' || f.value === filter || counts[f.value] > 0);
  const help = FILTER_HELP[filter];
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
  const ready = useMemo(() => readyRows({ tips: tips ?? [], waiting, due: lookState?.due.length ?? 0 }), [tips, waiting, lookState]);
  const onTop = searching ? [] : ready.filter((r) => (r.key === 'waiting'
    ? filter === 'all' || filter === 'new'
    : filter === 'all' && place === 'above'));
  const lookOnTop = onTop.some((r) => r.key === 'lookback');
  // Under the list: everything that isn't already said above it.
  const otherTips = onTop.some((r) => r.key === 'tips') ? tips?.filter((t) => !isNewAnswer(t)) : tips;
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

      {/* First on the page, and the cards below step aside while you search: results must not start behind the keyboard. */}
      <div className="field" style={{ position: 'relative' }}>
        <label htmlFor="search" className="sr-only">Search</label>
        <span style={{ position: 'absolute', left: 14, top: 14, color: 'var(--faint)' }}><Icon name="search" size={18} /></span>
        <input id="search" type="search" className="input" style={{ paddingLeft: 42 }} placeholder="Search name, ticker or what they do" value={q} onChange={(e) => change({ q: e.target.value })} />
      </div>
      {place && <ReadyCard rows={onTop} />}
      {data.length > 2 && !searching && (
        <a className="sell-link history-find" href={href({ name: 'find' })}>
          <Icon name="locate" size={18} />
          <b style={{ flex: 1, minWidth: 0 }}>Find by what matters to you</b>
          <Icon name="chevron" size={16} />
        </a>
      )}
      {(filters.length > 2 || filter !== 'all') && <div className="history-filters" role="group" aria-label="Show">
        {filters.map((f) => (
          <button key={f.value} className="chip select" aria-pressed={filter === f.value} onClick={() => change({ filter: f.value, open: [] })}>
            {f.label}<span className="chip-count num"><span className="sr-only">, </span>{counts[f.value]}</span>
          </button>
        ))}
      </div>}
      {filter !== 'all' && <p className="muted" style={{ fontSize: 13, margin: 0 }}>{help.help}</p>}

      {data.length > 1 && <div className="history-sort">
        <Segmented label="Sort by" value={sort} onChange={(v) => change({ sort: v, open: [] })} options={[
          { value: 'newest', label: 'Newest' },
          { value: 'fit', label: 'Best fit' },
          { value: 'kind', label: 'What they do' },
        ]} />
      </div>}

      <div className="history-list">
        {(loading || (loaded && !place)) && <section className="card"><div className="skeleton" style={{ height: 240 }} /></section>}
        <div role="status">
          {!loading && q.trim() && list.length > 0 && <p className="muted history-found">{list.length} {list.length === 1 ? 'company matches' : 'companies match'} “{q.trim()}”{filter === 'all' ? '' : ` in ${HISTORY_FILTERS.find((f) => f.value === filter)!.label}`}</p>}
        </div>
        {!loading && place && list.length === 0 && (
          <section className="card">
            <p className="muted">{q ? `No companies match “${q}”.` : help.empty}</p>
            {askedTip ? (
              <a className="history-tip-link" href={href({ name: 'tips', key: askedTip.key })}>
                {askedTip.answer ? `You asked Claude about ${tipName(askedTip)} — see the answer` : isLateTip(askedTip) ? `The answer on ${askedTip.query} is late — see what you can check` : `Claude is looking into ${askedTip.query} — see your tips`} <Icon name="chevron" size={14} />
              </a>
            ) : q.trim() && filter === 'all' && (
              <a className="history-tip-link" href={href({ name: 'tip', q: q.trim() })}>Heard about “{q.trim()}” somewhere? Check the tip <Icon name="chevron" size={14} /></a>
            )}
          </section>
        )}
        {place && sections.map((s) => (
          <Section key={`${filter}/${sort}/${s.id}`} s={s} open={open.includes(s.id)} looked={looked} files={files}
            onToggle={() => change({ open: open.includes(s.id) ? open.filter((x) => x !== s.id) : [...open, s.id] })} />
        ))}
      </div>

      <FitGuideSheet open={guide} onClose={() => setGuide(false)} scores={data.map((r) => r.fitScore)} />

      {look && place && !lookOnTop && (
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
      {place && !!otherTips?.length && (
        <a className="sell-link" href={href({ name: 'tips' })}>
          <span className="tip-entry-icon" aria-hidden="true"><Icon name="layers" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}><b>Your tips</b><span className="faint">{tipsLine(otherTips)}</span></span>
          {otherTips.some(isNewAnswer) && <span className="tips-new" aria-hidden="true">New</span>}
          <Icon name="chevron" size={16} />
        </a>
      )}
    </main>
  );
}

/** One part of the list: its heading, then its rows. A folded one shows who's in it, so you know what to open. */
function Section({ s, open, onToggle, looked, files }: {
  s: HistorySection; open: boolean; onToggle: () => void; looked: Map<string, LookReview>; files: Map<string, number>;
}) {
  const rows = s.cap && !open ? s.rows.slice(0, s.cap) : s.rows;
  const list = (
    <div className="list">
      {rows.map((r) => (s.style === 'full'
        ? <FullRow key={r.id} r={r} looked={looked.get(r.id)} moments={files.get(r.id)} />
        : <ShortRow key={r.id} r={r} />))}
    </div>
  );
  if (s.folded) return (
    <section className="card history-section">
      <h2>
        <button className="history-fold" aria-expanded={open} onClick={onToggle}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="history-fold-top">{s.title}<span className="faint num"><span className="sr-only">, </span>{s.rows.length}</span></span>
            {!open && <span className="history-names">{s.rows.map((r) => shortName(r.name)).join(', ')}</span>}
          </span>
          <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
        </button>
      </h2>
      {open && list}
    </section>
  );
  return (
    <section className="history-part">
      {s.title && <h2 className="history-title">{s.title}{s.note && <span className="faint num">{s.note}</span>}<span className="faint num history-count">{s.rows.length}<span className="sr-only"> {s.rows.length === 1 ? 'company' : 'companies'}</span></span></h2>}
      <div className="card history-section">
        {list}
        {s.cap && (
          <button className="history-all" aria-expanded={open} onClick={onToggle}>{open ? 'Show fewer' : `Show all ${s.rows.length} you chose`}</button>
        )}
      </div>
    </section>
  );
}
