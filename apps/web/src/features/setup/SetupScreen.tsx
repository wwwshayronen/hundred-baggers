import { api, resetCache, setDemo, useDemo } from '../../api/index.ts';
import { signOut, useAuth } from '../../firebase/auth.ts';
import { useToast } from '../../ui/Toast.tsx';
import { NotifyPrompt } from '../today/NotifyPrompt.tsx';

const FILTERS = [
  ['Company size', 'Under ~$1B (most $100–700M)'],
  ['Return on capital', 'Ideally above 15%'],
  ['Owned by insiders', 'Ideally above 10%'],
  ['Markets', 'US, Canada, UK, Europe, Israel'],
  ['Skipped', 'Biotech, mining, crypto lottery tickets'],
];

export function SetupScreen() {
  const auth = useAuth();
  const demo = useDemo();
  const toast = useToast();
  const user = auth.status === 'signed-in' ? auth.user : null;

  return (
    <main className="screen">
      <header>
        <div className="eyebrow">Account & notifications</div>
        <h1 className="title-xl">Setup</h1>
      </header>

      {user && !demo && (
        <section className="card row" style={{ gap: 14 }}>
          {user.photoURL
            ? <img src={user.photoURL} alt="" width={48} height={48} style={{ borderRadius: 14 }} referrerPolicy="no-referrer" />
            : <span className="avatar">{(user.displayName ?? '?').slice(0, 1)}</span>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{user.displayName}</div>
            <div className="muted" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
          </div>
          <button className="btn small ghost" onClick={async () => { await signOut(); resetCache(); }}>Sign out</button>
        </section>
      )}

      {!demo && <NotifyPrompt />}
      {!demo && user && (
        <button className="btn ghost small" onClick={async () => {
          try { await api.testPush(); toast('Test notification sent'); } catch (e) { toast((e as Error).message); }
        }}>Send a test notification</button>
      )}

      <section className="card">
        <h2 className="title-m" style={{ marginBottom: 4 }}>What Claude hunts for</h2>
        <p className="muted" style={{ fontSize: 13, marginBottom: 10 }}>
          Claude researches one new company every morning before 9:00, plus a new chapter on any stock you asked it to keep researching.
        </p>
        {FILTERS.map(([k, v]) => (
          <div key={k} className="spread" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}>
            <span className="muted">{k}</span><span style={{ textAlign: 'right' }}>{v}</span>
          </div>
        ))}
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <h2 className="title-m">Demo</h2>
        <p className="muted" style={{ fontSize: 13 }}>
          {demo ? 'You’re looking at a fictional company and portfolio.' : 'See the app with a fictional company and portfolio.'}
        </p>
        <button className="btn" onClick={() => setDemo(!demo)}>{demo ? 'Leave demo' : 'Try demo'}</button>
      </section>
    </main>
  );
}
