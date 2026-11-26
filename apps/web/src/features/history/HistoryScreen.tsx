import { useMemo, useState } from 'react';
import type { ReportStatus } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { relativeDay } from '../../lib/format.ts';
import { Icon } from '../../ui/Icon.tsx';

type Filter = 'all' | 'added' | 'watchlist' | 'researching' | 'passed';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'added', label: 'Bought' },
  { value: 'watchlist', label: 'Watchlist' },
  { value: 'researching', label: 'Researching' },
  { value: 'passed', label: 'Passed' },
];
const STATUS_CHIP: Record<ReportStatus, [string, string]> = {
  new: ['New', 'good'], researching: ['Researching', 'ok'], added: ['Bought', 'good'], watchlist: ['Watchlist', ''], passed: ['Passed', ''],
};

export function HistoryScreen() {
  const { data = [], loading } = useResource('reports', api.reports);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const list = useMemo(() => data.filter((r) =>
    (filter === 'all' || r.status === filter) &&
    (!q || `${r.ticker} ${r.name}`.toLowerCase().includes(q.toLowerCase()))), [data, filter, q]);

  return (
    <main className="screen">
      <header>
        <div className="eyebrow">{data.length} companies researched</div>
        <h1 className="title-xl">History</h1>
      </header>

      <div className="field" style={{ position: 'relative' }}>
        <label htmlFor="search" className="sr-only">Search</label>
        <span style={{ position: 'absolute', left: 14, top: 14, color: 'var(--faint)' }}><Icon name="search" size={18} /></span>
        <input id="search" className="input" style={{ paddingLeft: 42 }} placeholder="Search ticker or name" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        {FILTERS.map((f) => (
          <button key={f.value} className="chip select" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>{f.label}</button>
        ))}
      </div>

      <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {loading && <div className="skeleton" style={{ height: 240, margin: '12px 0' }} />}
        {!loading && list.length === 0 && <p className="muted" style={{ padding: '18px 0' }}>Nothing here yet.</p>}
        <div className="list">
          {list.map((r) => {
            const [label, tone] = STATUS_CHIP[r.status];
            return (
              <a key={r.id} className="list-item" href={href({ name: 'report', id: r.id })}>
                <span className="avatar">{r.ticker.slice(0, 4)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="row" style={{ gap: 8 }}><b>{r.ticker}</b><span className={`chip ${tone}`} style={{ padding: '2px 8px', fontSize: 11 }}>{label}</span></span>
                  <span className="muted" style={{ display: 'block', fontSize: 13 }}>
                    {relativeDay(r.createdAt)} · fit {r.fitScore.toFixed(1)}{r.days > 1 ? ` · ${r.days - 1} deep dive${r.days > 2 ? 's' : ''}` : ''}
                  </span>
                </span>
                <Icon name="chevron" size={16} />
              </a>
            );
          })}
        </div>
      </section>
    </main>
  );
}
