import { useLayoutEffect, useState } from 'react';
import { href } from '../../app/router.ts';
import type { ReadyRow } from '../../lib/historyReady.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';

/** How long the list waits for tips and look-backs once the companies themselves have loaded. */
const WAIT_MS = 400;

/**
 * Where tips and look-backs that are ready go, decided once per visit (null until then): above the list when they
 * load in time, under it when they don't — so the list never jumps down while you're reading or tapping it.
 */
export function useReadyPlace(listLoaded: boolean, extrasLoaded: boolean): 'above' | 'below' | null {
  const [place, setPlace] = useState<'above' | 'below' | null>(() => (listLoaded && extrasLoaded ? 'above' : null));
  useLayoutEffect(() => {
    if (!listLoaded || place) return;
    if (extrasLoaded) { setPlace('above'); return; }
    const t = setTimeout(() => setPlace('below'), WAIT_MS);
    return () => clearTimeout(t);
  }, [listLoaded, extrasLoaded, place]);
  return place;
}

const ICONS: Record<ReadyRow['key'], IconName> = { tips: 'sparkle', waiting: 'bell', lookback: 'calendar' };

const link = (r: ReadyRow) => (r.key === 'tips' ? href(r.tipKey ? { name: 'tips', key: r.tipKey } : { name: 'tips' })
  : href({ name: r.key === 'waiting' ? 'undecided' : 'lookback' }));

/** Everything new or ready, one line each. Nothing at all when there's nothing. */
export function ReadyCard({ rows }: { rows: ReadyRow[] }) {
  if (!rows.length) return null;
  return (
    <section className="card history-ready" aria-labelledby="history-ready-title">
      <h2 id="history-ready-title">Ready for you</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.key}>
            <a href={link(r)}>
              <Icon name={ICONS[r.key]} size={18} />
              <span className="history-ready-text">{r.text}</span>
              {r.key === 'tips' ? <span className="tips-new">{r.note}</span> : <span className="history-ready-note faint">{r.note}</span>}
              <Icon name="chevron" size={16} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
