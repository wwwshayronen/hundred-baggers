import { useEffect } from 'react';
import { resetCache, setDemo, useDemo } from '../../api/index.ts';
import { signOut, useAuth } from '../../firebase/auth.ts';
import { href, navigate } from '../../app/router.ts';
import { reopenIntro } from '../../lib/intro.ts';
import { Icon } from '../../ui/Icon.tsx';
import { NotifyCard } from './NotifyCard.tsx';
import { ResearchFilters } from './ResearchFilters.tsx';

export function SetupScreen({ section }: { section?: 'notify' | 'demo' }) {
  const auth = useAuth();
  const demo = useDemo();
  // Arriving from Today's "how to fix it" link or the demo badge: bring that card into view.
  useEffect(() => {
    if (!section) return;
    const t = setTimeout(() => document.getElementById(section)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 150);
    return () => clearTimeout(t);
  }, [section]);
  const user = auth.status === 'signed-in' ? auth.user : null;
  const leaveDemo = () => {
    // Signed out, the next page is sign-in: end up on Today after it, not back here.
    if (!user) navigate({ name: 'today' });
    setDemo(false);
  };

  return (
    <main className="screen">
      <header>
        <div className="eyebrow">Account, filters & notifications</div>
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

      <ResearchFilters key={demo ? 'demo' : user?.uid ?? 'you'} />

      <NotifyCard />

      <section className="card stack" style={{ gap: 10 }}>
        <h2 className="title-m">New to investing?</h2>
        <p className="muted" style={{ fontSize: 13 }}>
          A one-minute tour of how the app works, a short course on the 100-bagger way, a plain-words guide to every number and idea in the research, and a two-minute money plan before you buy.
        </p>
        <button className="btn" onClick={reopenIntro}><Icon name="sparkle" size={18} />How this app works</button>
        <a className="btn" href={href({ name: 'learn' })}><Icon name="book" size={18} />Learn: course &amp; words</a>
        <a className="btn" href={href({ name: 'plan' })}><Icon name="shield" size={18} />Your money plan</a>
      </section>

      <section id="demo" className="card stack" style={{ gap: 10, scrollMarginTop: 72 }}>
        <h2 className="title-m">Demo</h2>
        <p className="muted" style={{ fontSize: 13 }}>
          {demo ? `You’re looking at made-up companies and a made-up portfolio.${user ? '' : ' Sign in to get real research and keep your own 10.'}` : 'See the app with a fictional company and portfolio.'}
        </p>
        {demo
          ? <button className={user ? 'btn' : 'btn primary'} onClick={leaveDemo}>{user ? 'Leave demo' : 'Leave demo and sign in'}</button>
          : <button className="btn" onClick={() => setDemo(true)}>Try demo</button>}
      </section>
    </main>
  );
}
