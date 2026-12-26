import { api, useResource } from '../../api/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';

interface Candidate { id: string; ticker: string; name: string; fitScore: number | null; group: 'mine' | 'researched' }

/**
 * Companies you can compare with: your 10 first, then everything Claude researched for you.
 * `outsideMy10` lists only stocks you don't hold (for "a better idea" in the sell check).
 */
export function ComparePicker({ exclude, current, onPick, outsideMy10 = false }: {
  exclude: string; current?: string; onPick: (id: string, ticker: string) => void; outsideMy10?: boolean;
}) {
  const { data: holdings, loading: l1, error: e1, reload: r1 } = useResource('portfolio', api.portfolio);
  const { data: reports, loading: l2, error: e2, reload: r2 } = useResource('reports', api.reports);

  if ((l1 && !holdings) || (l2 && !reports)) return <div className="skeleton" style={{ height: 220, margin: '12px 0' }} />;

  if (!reports && e2) return <LoadError what="your companies" error={e2} onRetry={r2} />;
  // Without your 10 we can't tell which of them you already own.
  if (!holdings && e1) return <LoadError what="your 10" error={e1} onRetry={r1} />;

  const seen = new Set([exclude]);
  const list: Candidate[] = [];
  for (const h of holdings ?? []) {
    if (seen.has(h.reportId)) continue;
    seen.add(h.reportId);
    if (outsideMy10) continue;
    list.push({ id: h.reportId, ticker: h.ticker, name: h.name, fitScore: h.fitScore, group: 'mine' });
  }
  for (const r of reports ?? []) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    list.push({ id: r.id, ticker: r.ticker, name: r.name, fitScore: r.fitScore, group: 'researched' });
  }

  if (!list.length) {
    return <p className="muted" style={{ padding: '14px 0' }}>
      {outsideMy10 ? 'No other researched stocks yet — the daily picks will show up here.' : 'Nothing to compare with yet — come back after a few daily picks.'}
    </p>;
  }

  return (
    <div className="list">
      {(['mine', 'researched'] as const).map((group) => {
        const items = list.filter((c) => c.group === group);
        if (!items.length) return null;
        return (
          <div key={group}>
            <div className="eyebrow" style={{ padding: '14px 0 2px' }}>{group === 'mine' ? 'In your 10' : 'Researched for you'}</div>
            {items.map((c) => (
              <button key={c.id} className="list-item" onClick={() => onPick(c.id, c.ticker)} aria-pressed={c.id === current}>
                <span className="avatar">{c.ticker.slice(0, 4)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{c.ticker}</b>
                  <span className="muted" style={{ display: 'block', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</span>
                </span>
                {c.id === current
                  ? <Icon name="check" size={18} />
                  : <span className="num faint" style={{ fontSize: 13 }}>fit {c.fitScore?.toFixed(1) ?? '—'}</span>}
                <Icon name="chevron" size={16} />
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}
