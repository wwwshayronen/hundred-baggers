import { useInstall } from '../lib/install.ts';
import { Icon } from './Icon.tsx';

/** "Install the app" banner, only in a browser tab. */
export function InstallBanner({ aboveTabs }: { aboveTabs: boolean }) {
  const { mode, install, dismiss } = useInstall();
  if (!mode) return null;

  return (
    <div className={`install-banner${aboveTabs ? ' above-tabs' : ''}`} role="dialog" aria-label="Install the app">
      <img src="/icon-192.png" alt="" width={44} height={44} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Get the app</div>
        {mode === 'prompt' ? (
          <div className="muted" style={{ fontSize: 13 }}>Opens full screen and gets your 9:00 research.</div>
        ) : (
          <div className="muted" style={{ fontSize: 13 }}>
            Tap <span className="ios-share" aria-label="Share"><Icon name="share" size={14} /></span> then <b style={{ color: 'var(--text)' }}>Add to Home Screen</b>.
          </div>
        )}
      </div>
      {mode === 'prompt' && <button className="btn small primary" onClick={install}>Install</button>}
      <button className="icon-btn bare" onClick={dismiss} aria-label="Not now"><Icon name="close" size={18} /></button>
    </div>
  );
}
