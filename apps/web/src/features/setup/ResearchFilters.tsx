import { useEffect, useState } from 'react';
import { MARKET_OPTIONS, SECTOR_OPTIONS, type ResearchSettings } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import { money } from '../../lib/format.ts';
import { useToast } from '../../ui/Toast.tsx';

const CAPS = [300e6, 500e6, 1e9, 2e9, 5e9];

/** Your own research filters — Claude picks tomorrow's stock for you with these. */
export function ResearchFilters() {
  const { data: saved } = useResource('settings', api.settings);
  const [s, setS] = useState<ResearchSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { if (saved) setS(saved); }, [saved]);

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

      <div className="field">
        <span className="label">Biggest company size</span>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {CAPS.map((c) => (
            <button key={c} className="chip select" aria-pressed={s.maxMarketCapUsd === c} onClick={() => setS({ ...s, maxMarketCapUsd: c })}>{money(c)}</button>
          ))}
        </div>
        <span className="faint" style={{ fontSize: 12 }}>Smaller companies have more room to grow 100×, but swing harder.</span>
      </div>

      <div className="field">
        <div className="spread"><label htmlFor="roic">Earns at least this on its money</label><b className="num">{s.minRoicPct}%</b></div>
        <input id="roic" type="range" min={0} max={40} step={1} value={s.minRoicPct} onChange={(e) => setS({ ...s, minRoicPct: Number(e.target.value) })} />
      </div>

      <div className="field">
        <div className="spread"><label htmlFor="insider">Owned by insiders, at least</label><b className="num">{s.minInsiderPct}%</b></div>
        <input id="insider" type="range" min={0} max={50} step={1} value={s.minInsiderPct} onChange={(e) => setS({ ...s, minInsiderPct: Number(e.target.value) })} />
      </div>

      <div className="field">
        <span className="label">Markets</span>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {MARKET_OPTIONS.map((m) => <button key={m} className="chip select" aria-pressed={s.markets.includes(m)} onClick={() => toggle('markets', m)}>{m}</button>)}
        </div>
      </div>

      <div className="field">
        <span className="label">Skip these sectors</span>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {SECTOR_OPTIONS.map((m) => <button key={m} className="chip select" aria-pressed={s.avoidSectors.includes(m)} onClick={() => toggle('avoidSectors', m)}>{m}</button>)}
        </div>
      </div>

      <button className="btn primary block" onClick={save} disabled={busy || !dirty}>{dirty ? 'Save my filters' : 'Saved'}</button>
    </section>
  );
}
