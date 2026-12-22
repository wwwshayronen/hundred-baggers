import { useEffect, useState, type ReactNode } from 'react';
import { MARKET_OPTIONS, SECTOR_OPTIONS, type ResearchSettings } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import { FILTER_EXPLAINERS, hintFor, type FilterKey } from '../../lib/filterHelp.ts';
import { money } from '../../lib/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';

const CAPS = [300e6, 500e6, 1e9, 2e9, 5e9];

/** Your own research filters — Claude picks tomorrow's stock for you with these. */
export function ResearchFilters() {
  const { data: saved, error, reload } = useResource('settings', api.settings);
  const [s, setS] = useState<ResearchSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<FilterKey | null>(null);
  const toast = useToast();
  useEffect(() => { if (saved) setS(saved); }, [saved]);

  if (!s && error) return <LoadError what="your filters" error={error} onRetry={reload} safe="Your saved filters still apply" />;
  if (!s) return <div className="skeleton" style={{ height: 380 }} />;
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);

  const toggle = (key: 'markets' | 'avoidSectors', v: string) =>
    setS({ ...s, [key]: s[key].includes(v) ? s[key].filter((x) => x !== v) : [...s[key], v] });

  const save = async () => {
    if (!s.markets.length) return toast('Pick at least one market');
    setBusy(true);
    try {
      await api.saveSettings(s);
      invalidate('settings');
      toast('Saved — tomorrow’s research follows your filters');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card stack" style={{ gap: 18 }}>
      <div>
        <h2 className="title-m">What Claude hunts for you</h2>
        <p className="muted" style={{ fontSize: 13 }}>Your daily pick follows these. Changes apply from the next morning’s research.</p>
      </div>

      <Filter k="maxMarketCapUsd" s={s} onInfo={setInfo} label={<span className="label">Biggest company size</span>}>
        <div className="row" role="group" aria-label="Biggest company size" style={{ flexWrap: 'wrap', gap: 8 }}>
          {CAPS.map((c) => (
            <button key={c} className="chip select" aria-pressed={s.maxMarketCapUsd === c} onClick={() => setS({ ...s, maxMarketCapUsd: c })}>{money(c)}</button>
          ))}
        </div>
      </Filter>

      <Filter k="minRoicPct" s={s} onInfo={setInfo} value={`${s.minRoicPct}%`} label={<label htmlFor="roic">Earns at least this on its money</label>}>
        <input id="roic" type="range" min={0} max={40} step={1} value={s.minRoicPct} aria-describedby="hint-minRoicPct" onChange={(e) => setS({ ...s, minRoicPct: Number(e.target.value) })} />
      </Filter>

      <Filter k="minInsiderPct" s={s} onInfo={setInfo} value={`${s.minInsiderPct}%`} label={<label htmlFor="insider">Owned by insiders, at least</label>}>
        <input id="insider" type="range" min={0} max={50} step={1} value={s.minInsiderPct} aria-describedby="hint-minInsiderPct" onChange={(e) => setS({ ...s, minInsiderPct: Number(e.target.value) })} />
      </Filter>

      <Filter k="markets" s={s} onInfo={setInfo} label={<span className="label">Markets</span>}>
        <div className="row" role="group" aria-label="Markets" style={{ flexWrap: 'wrap', gap: 8 }}>
          {MARKET_OPTIONS.map((m) => <button key={m} className="chip select" aria-pressed={s.markets.includes(m)} onClick={() => toggle('markets', m)}>{m}</button>)}
        </div>
      </Filter>

      <Filter k="avoidSectors" s={s} onInfo={setInfo} label={<span className="label">Skip these sectors</span>}>
        <div className="row" role="group" aria-label="Skip these sectors" style={{ flexWrap: 'wrap', gap: 8 }}>
          {SECTOR_OPTIONS.map((m) => <button key={m} className="chip select" aria-pressed={s.avoidSectors.includes(m)} onClick={() => toggle('avoidSectors', m)}>{m}</button>)}
        </div>
      </Filter>

      <button className="btn primary block" onClick={save} disabled={busy || !dirty}>{dirty ? 'Save my filters' : 'Saved'}</button>
      <FilterSheet k={info} onClose={() => setInfo(null)} />
    </section>
  );
}

/** One filter: its label with an ⓘ, the control, and a live plain-words line about the current choice. */
function Filter({ k, s, label, value, onInfo, children }: {
  k: FilterKey; s: ResearchSettings; label: ReactNode; value?: string; onInfo: (k: FilterKey) => void; children: ReactNode;
}) {
  const hint = hintFor(k, s);
  return (
    <div className="field">
      <div className="spread">
        <span className="filter-label">
          {label}
          <button className="info-btn" onClick={() => onInfo(k)} aria-label={`What does “${FILTER_EXPLAINERS[k].title}” mean?`}>
            <Icon name="info" size={16} />
          </button>
        </span>
        {value && <b className="num">{value}</b>}
      </div>
      {children}
      <p id={`hint-${k}`} className={`filter-hint ${hint.tone}`} aria-live="polite">{hint.text}</p>
    </div>
  );
}

function FilterSheet({ k, onClose }: { k: FilterKey | null; onClose: () => void }) {
  const e = k ? FILTER_EXPLAINERS[k] : null;
  return (
    <Sheet open={!!e} onClose={onClose} title={e?.title ?? ''}>
      {e && (
        <div className="stack" style={{ gap: 14 }}>
          {e.term && <div className="faint" style={{ fontSize: 12, marginTop: -8 }}>Pros call it: {e.term}</div>}
          <div><div className="title-m">What it means</div><p className="body">{e.what}</p></div>
          <div><div className="title-m">What good looks like</div><p className="body">{e.good}</p></div>
          <div><div className="title-m">Why it matters for a 100-bagger</div><p className="body">{e.why}</p></div>
          <div className="card tight" style={{ background: 'var(--accent-soft)', borderColor: 'transparent' }}>
            <div className="eyebrow" style={{ color: 'var(--accent)', marginBottom: 4 }}>Moving this filter</div>
            <p style={{ fontSize: 14 }}>{e.tradeOff}</p>
          </div>
        </div>
      )}
    </Sheet>
  );
}
