import { useState } from 'react';
import { PORTFOLIO_SIZE } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { relativeDay } from '../../lib/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';

const fitClass = (f: number | null) => (f === null ? '' : f >= 7 ? 'good' : f >= 5 ? 'ok' : 'bad');

export function PortfolioScreen() {
  const { data: items = [], loading } = useResource('portfolio', api.portfolio);
  const [open, setOpen] = useState<PortfolioItem | null>(null);
  const toast = useToast();
  const scores = items.map((i) => i.fitScore).filter((x): x is number => x !== null);
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  const slots = Array.from({ length: PORTFOLIO_SIZE }, (_, i) => items.find((h) => h.slot === i + 1) ?? null);

  const remove = async (h: PortfolioItem) => {
    await api.removeHolding(h.slot);
    invalidate('portfolio', 'today', 'reports');
    setOpen(null);
    toast(`${h.ticker} moved to your watchlist`);
  };

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">Coffee-can portfolio</div>
          <h1 className="title-xl">My 10</h1>
        </div>
        <a className="btn small" href={href({ name: 'simulate' })}><Icon name="simulate" size={16} /> Simulate</a>
      </header>

      <section className="card hero">
        <div className="metric-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div><div className="faint" style={{ fontSize: 12 }}>Slots filled</div><div className="num title-l">{items.length}/{PORTFOLIO_SIZE}</div></div>
          <div><div className="faint" style={{ fontSize: 12 }}>Avg 100× fit</div><div className={`num title-l ${fitClass(avg)}`}>{avg?.toFixed(1) ?? '—'}</div></div>
          <div><div className="faint" style={{ fontSize: 12 }}>Each stock</div><div className="num title-l">10%</div></div>
        </div>
        <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>
          The 100-bagger way: buy 10, hold for years, and let one or two big winners carry the rest.
        </p>
      </section>

      <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {loading && <div className="skeleton" style={{ height: 300, margin: '12px 0' }} />}
        <div className="list">
          {!loading && slots.map((h, i) =>
            h ? (
              <button key={i} className="list-item" onClick={() => setOpen(h)}>
                <span className="avatar">{h.ticker.slice(0, 4)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{h.ticker}</b>
                  <span className="muted" style={{ display: 'block', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.name} · since {relativeDay(h.addedAt)}</span>
                </span>
                <span className={`num ${fitClass(h.fitScore)}`} style={{ fontWeight: 700 }}>{h.fitScore?.toFixed(1) ?? '—'}</span>
                <Icon name="chevron" size={16} />
              </button>
            ) : (
              <a key={i} className="list-item" href={href({ name: 'today' })} style={{ color: 'var(--faint)' }}>
                <span className="avatar" style={{ background: 'transparent', border: '1.5px dashed var(--line-strong)', color: 'var(--faint)' }}>{i + 1}</span>
                <span style={{ flex: 1 }}>Empty slot — see today’s pick</span>
                <Icon name="plus" size={16} />
              </a>
            ),
          )}
        </div>
      </section>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `${open.ticker} · ${open.name}` : ''}>
        {open && (
          <div className="stack" style={{ gap: 14 }}>
            <p className="body">{open.oneLiner}</p>
            {open.note && <div className="card tight"><div className="eyebrow" style={{ marginBottom: 4 }}>Why you bought it</div><p>{open.note}</p></div>}
            <a className="btn block" href={href({ name: 'report', id: open.reportId })} onClick={() => setOpen(null)}>Open the research</a>
            <button className="btn ghost block bad" onClick={() => remove(open)}><Icon name="trash" size={18} /> Remove from my 10</button>
          </div>
        )}
      </Sheet>
    </main>
  );
}
