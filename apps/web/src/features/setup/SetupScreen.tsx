import { useEffect, useState } from 'react';
import type { Settings } from '@hb/shared';
import { api, clearNeedsToken, invalidate, setDemo, useDemo, useResource } from '../../api/index.ts';
import { getConnection, setConnection } from '../../api/httpApi.ts';
import { money } from '../../lib/format.ts';
import { useToast } from '../../ui/Toast.tsx';
import { NotifyPrompt } from '../today/NotifyPrompt.tsx';

const MARKETS = ['US', 'Canada', 'UK', 'Europe', 'Israel', 'Asia'];
const SECTORS = ['Biotech', 'Mining', 'Oil & gas', 'Banks', 'Crypto', 'Cannabis'];
const CAPS = [300e6, 500e6, 1e9, 2e9, 5e9];

export function SetupScreen() {
  const { data: saved, error } = useResource('settings', api.settings);
  const [s, setS] = useState<Settings | null>(null);
  const [conn, setConn] = useState(getConnection);
  const demo = useDemo();
  const toast = useToast();
  useEffect(() => { if (saved) setS(saved); }, [saved]);

  const saveConnection = () => {
    setConnection(conn);
    setDemo(false);
    clearNeedsToken();
    toast('Connecting to your server…');
  };

  const server = (
    <section className="card stack" style={{ gap: 14 }}>
      <h2 className="title-m">Server</h2>
      <p className="muted" style={{ fontSize: 13 }}>
        {demo ? 'You’re looking at demo data with a fictional company. Connect your server to get real research.' : error ? 'Enter your access token to connect.' : 'Connected to your research server.'}
      </p>
      <div className="field">
        <label htmlFor="base">Server address (leave empty if this app is served by it)</label>
        <input id="base" className="input" placeholder="https://your-app.up.railway.app" value={conn.base} onChange={(e) => setConn({ ...conn, base: e.target.value.replace(/\/$/, '') })} />
      </div>
      <div className="field">
        <label htmlFor="token">Access token (APP_TOKEN)</label>
        <input id="token" className="input" type="password" value={conn.token} onChange={(e) => setConn({ ...conn, token: e.target.value })} />
      </div>
      <div className="row">
        <button className="btn" style={{ flex: 1 }} onClick={saveConnection}>Connect</button>
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => setDemo(!demo)}>{demo ? 'Leave demo' : 'Try demo'}</button>
      </div>
      {!demo && !error && (
        <button className="btn ghost small" onClick={async () => { await api.testPush(); toast('Test notification sent'); }}>Send a test notification</button>
      )}
    </section>
  );

  if (!s) return <main className="screen"><h1 className="title-xl">Setup</h1>{error ? server : <div className="skeleton" style={{ height: 400 }} />}</main>;

  const toggle = (key: 'markets' | 'avoidSectors', v: string) =>
    setS({ ...s, [key]: s[key].includes(v) ? s[key].filter((x) => x !== v) : [...s[key], v] });

  const save = async () => {
    try {
      await api.saveSettings(s);
      invalidate('settings');
      toast('Saved — Claude uses this from tomorrow');
    } catch (e) {
      toast((e as Error).message);
    }
  };


  return (
    <main className="screen">
      <header>
        <div className="eyebrow">What Claude hunts for</div>
        <h1 className="title-xl">Setup</h1>
      </header>

      <NotifyPrompt />

      <section className="card stack" style={{ gap: 18 }}>
        <h2 className="title-m">Daily research</h2>
        <div className="field">
          <label htmlFor="time">Notification time</label>
          <input id="time" className="input" type="time" value={s.notifyAt} onChange={(e) => setS({ ...s, notifyAt: e.target.value })} />
          <span className="faint" style={{ fontSize: 12 }}>Claude starts researching an hour earlier · {s.timezone}</span>
        </div>
        <div className="field">
          <span className="label">Biggest company size to consider</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {CAPS.map((c) => (
              <button key={c} className="chip select" aria-pressed={s.maxMarketCapUsd === c} onClick={() => setS({ ...s, maxMarketCapUsd: c })}>{money(c)}</button>
            ))}
          </div>
          <span className="faint" style={{ fontSize: 12 }}>Smaller companies have more room to grow 100×, but are riskier.</span>
        </div>
        <div className="field">
          <div className="spread"><label htmlFor="roic">Minimum return on capital</label><b className="num">{s.minRoicPct}%</b></div>
          <input id="roic" type="range" min={0} max={40} step={1} value={s.minRoicPct} onChange={(e) => setS({ ...s, minRoicPct: Number(e.target.value) })} />
        </div>
        <div className="field">
          <div className="spread"><label htmlFor="insider">Minimum owned by insiders</label><b className="num">{s.minInsiderPct}%</b></div>
          <input id="insider" type="range" min={0} max={50} step={1} value={s.minInsiderPct} onChange={(e) => setS({ ...s, minInsiderPct: Number(e.target.value) })} />
        </div>
        <div className="field">
          <span className="label">Markets</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {MARKETS.map((m) => <button key={m} className="chip select" aria-pressed={s.markets.includes(m)} onClick={() => toggle('markets', m)}>{m}</button>)}
          </div>
        </div>
        <div className="field">
          <span className="label">Skip these sectors</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {SECTORS.map((m) => <button key={m} className="chip select" aria-pressed={s.avoidSectors.includes(m)} onClick={() => toggle('avoidSectors', m)}>{m}</button>)}
          </div>
        </div>
        <button className="btn primary block" onClick={save}>Save</button>
      </section>

      {server}
    </main>
  );
}
