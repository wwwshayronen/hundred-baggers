import { useEffect, useState } from 'react';
import { PORTFOLIO_SIZE } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { money, relativeDay } from '../../lib/format.ts';
import { perStock } from '../../lib/moneyPlan.ts';
import { useMoneyPlan } from '../plan/planStore.ts';
import { checkTiming } from '../../lib/storyCheck.ts';
import { benchItems, openSlotsRow } from '../../lib/watchBench.ts';
import { AvgFitSheet } from '../report/FitGuide.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { HoldingSheet } from './HoldingSheet.tsx';
import { PortfolioHealth } from './PortfolioHealth.tsx';
import { WatchBench } from './WatchBench.tsx';

const NO_ITEMS: PortfolioItem[] = [];

const fitClass = (f: number | null) => (f === null ? '' : f >= 7 ? 'good' : f >= 5 ? 'ok' : 'bad');

/** `slot` (from #/portfolio/<slot>) opens that holding's sheet once your 10 has loaded; `check` opens it at its check-up. */
export function PortfolioScreen({ slot, check }: { slot?: number; check?: boolean } = {}) {
  const { data: loaded, loading, error, reload } = useResource('portfolio', api.portfolio);
  const items = loaded ?? NO_ITEMS;
  const { data: reports } = useResource('reports', api.reports);
  const benchCount = reports ? benchItems(reports).length : 0;
  const [open, setOpen] = useState<PortfolioItem | null>(null);
  const [opened, setOpened] = useState(false);
  /** The link's sheet was closed: from then on every stock opens at the start. */
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!slot || opened || loading) return;
    setOpened(true);
    const h = items.find((x) => x.slot === slot);
    if (h) setOpen(h);
  }, [slot, opened, loading, items]);
  const plan = useMoneyPlan();
  const [fitOpen, setFitOpen] = useState(false);
  // Follow the live item, so a saved note or check-up shows straight away in the open sheet.
  const openItem = open ? items.find((h) => h.slot === open.slot) ?? open : null;
  const scores = items.map((i) => i.fitScore).filter((x): x is number => x !== null);
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  const toBench = () => {
    const el = document.getElementById('watchlist');
    el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true });
  };
  const stocks = [...items].sort((a, b) => a.slot - b.slot);
  const open10 = openSlotsRow(PORTFOLIO_SIZE - items.length, benchCount, items.length);

  if (!loaded && error) return (
    <main className="screen">
      <header>
        <div className="eyebrow">Coffee-can portfolio</div>
        <h1 className="title-xl">My 10</h1>
      </header>
      <LoadError what="your 10" error={error} onRetry={reload} safe="Your stocks and notes are safe" />
    </main>
  );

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
          <div><div className="faint" style={{ fontSize: 12 }}>Slots filled</div><div className="num title-l">{loaded ? `${items.length}/${PORTFOLIO_SIZE}` : '—'}</div></div>
          <div>
            <button className="fit-tile" onClick={() => setFitOpen(true)} aria-haspopup="dialog"
              aria-label={avg === null ? 'Average 100× fit: none yet. What does it mean?' : `Average 100× fit: ${avg.toFixed(1)} out of 10. What does it mean?`}>
              <span className="fit-tile-label" aria-hidden="true">Avg 100× fit <Icon name="info" size={12} /></span>
              <span className={`num title-l ${fitClass(avg)}`} style={{ display: 'block' }} aria-hidden="true">{avg?.toFixed(1) ?? '—'}</span>
            </button>
          </div>
          <div><div className="faint" style={{ fontSize: 12 }}>Each stock</div><div className="num title-l">{plan ? money(perStock(plan.total)) : '10%'}</div></div>
        </div>
        <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>
          The 100-bagger way: buy 10, hold for years, and let one or two big winners carry the rest.
        </p>
        <a className="plan-line" href={href({ name: 'plan' })}>
          <Icon name="shield" size={20} />
          <span style={{ flex: 1, minWidth: 0 }}>
            {plan
              ? <><b>Your plan: {money(plan.total, { compact: false })} for the 10</b><span className="faint">{plan.rules.length ? `${plan.rules.length} rule${plan.rules.length === 1 ? '' : 's'} you set` : 'About a tenth each'} · review or edit</span></>
              : <><b>Make your money plan</b><span className="faint">Are you ready, and how much per stock? · 2 min</span></>}
          </span>
          <Icon name="chevron" size={16} />
        </a>
      </section>

      <section className="card" aria-label="Your stocks" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {loading && <div className="skeleton" style={{ height: 300, margin: '12px 0' }} />}
        {!loading && (
          <div className="list">
            {stocks.length > 0 && <div className="slots-head faint" aria-hidden="true"><span>Your stocks</span><span>100× fit</span></div>}
            {stocks.map((h) => (
              <button key={h.slot} className="list-item" onClick={() => setOpen(h)}>
                <span className="avatar">{h.ticker.slice(0, 4)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{h.ticker}</b>
                  <span className="muted" style={{ display: 'block', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {checkTiming(h).due
                      ? <><span className="story-due-dot" aria-hidden="true" /><span className="ok">Story check due</span> · {h.name}</>
                      : <>{h.name} · since {relativeDay(h.addedAt)}</>}
                  </span>
                </span>
                <span className={`num ${fitClass(h.fitScore)}`} style={{ fontWeight: 700 }}><span className="sr-only">100× fit </span>{h.fitScore?.toFixed(1) ?? '—'}</span>
                <Icon name="chevron" size={16} />
              </button>
            ))}
            {/* Every open slot in one row: down to your watchlist when it has something, else today's research. */}
            {open10 && (open10.toList
              ? <button className="list-item open-slots" onClick={toBench}><OpenSlots {...open10} /></button>
              : <a className="list-item open-slots" href={href({ name: 'today' })}><OpenSlots {...open10} /></a>)}
          </div>
        )}
      </section>

      <AvgFitSheet open={fitOpen} onClose={() => setFitOpen(false)} items={items} />

      {!loading && <PortfolioHealth items={items} />}

      {!loading && reports && <WatchBench reports={reports} openSlots={PORTFOLIO_SIZE - items.length} />}

      <HoldingSheet holding={openItem} startAtCheck={!!check && openItem?.slot === slot && !closed} onClose={() => { setOpen(null); setClosed(true); }} />
    </main>
  );
}

function OpenSlots({ title, sub, toList }: { title: string; sub: string; toList: boolean }) {
  return (
    <>
      <span className="avatar" aria-hidden="true"><Icon name="plus" size={18} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b>{title}</b>
        <span className="open-slots-sub">{sub}</span>
      </span>
      <span className={toList ? 'open-slots-down' : undefined} aria-hidden="true"><Icon name="chevron" size={16} /></span>
    </>
  );
}
