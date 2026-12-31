import { useEffect, useRef, useState } from 'react';
import type { Route } from '../../app/router.ts';
import { setDemo } from '../../api/index.ts';
import { isStandalone, signedInBefore, signInWithGoogle } from '../../firebase/auth.ts';
import {
  EXAMPLE, doorCopy, errorCode, inAppBrowser, linkLine, signInProblem, type InApp, type SignInProblem,
} from '../../lib/frontDoor.ts';
import { isOnline, useOnline } from '../../lib/online.ts';
import { Icon } from '../../ui/Icon.tsx';
import { ScoreRing } from '../../ui/ScoreRing.tsx';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Google's sign-in: says what it's waiting for, and what to do when it doesn't work, right by the button. */
function GoogleSignIn({ problem: before }: { problem?: string }) {
  const online = useOnline();
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<SignInProblem | null>(() => (before ? signInProblem(before) : null));
  const attempt = useRef(0);

  // Coming back from Google's page is only known a moment after the first paint.
  useEffect(() => { if (before) setProblem(signInProblem(before)); }, [before]);
  // Back from Google's page can bring this page back just as you left it: still waiting for something that's over.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => { if (e.persisted) { attempt.current++; setWaiting(false); } };
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  const go = async () => {
    const mine = ++attempt.current; // tapping again replaces the first window; only the last one counts
    setProblem(null);
    setWaiting(true);
    let failed: SignInProblem | null = null;
    try {
      await signInWithGoogle();
    } catch (e) {
      failed = signInProblem(errorCode(e), isOnline());
    }
    if (attempt.current !== mine) return;
    setWaiting(false);
    setProblem(failed);
  };

  return (
    <div className="door-google">
      <button className="btn block google-btn" onClick={go} disabled={!online}>
        <GoogleMark /> {waiting ? 'Open Google again' : 'Continue with Google'}
      </button>
      <div role="status">
        {!online ? <p className="door-note">You’re offline. Signing in needs a connection.</p>
          : waiting ? <p className="door-note">Waiting for Google. Finish in the window that opened.</p>
          : !problem && <p className="door-note">Google shares your name, email and photo, never your password. The app never trades and can’t reach your money.</p>}
      </div>
      {problem && online && (
        <div className="door-problem" role="alert">
          <b>{problem.title}</b>
          <p>{problem.body}</p>
          {problem.code && <code>{problem.code}</code>}
        </div>
      )}
    </div>
  );
}

/** Google refuses to sign anyone in here: say so before they try, with the way out. */
function OpenInBrowser({ inApp, onAnyway }: { inApp: InApp; onAnyway: () => void }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };
  return (
    <section className="card stack door-inapp" aria-labelledby="inapp-head">
      <h2 id="inapp-head" className="title-m">To sign in, open this in your browser</h2>
      <p className="muted">You’re inside {inApp.app ?? 'another app'}, and Google doesn’t allow signing in there.</p>
      <ol className="door-steps">
        {inApp.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      <button className="btn block primary" onClick={copy}><Icon name={copied === 'yes' ? 'check' : 'copy'} size={18} /> {copied === 'yes' ? 'Link copied' : 'Copy the link instead'}</button>
      <div role="status">
        {copied === 'yes' && <p className="door-note">Now paste it in your browser’s address bar.</p>}
        {copied === 'no' && <p className="door-note">Copying is blocked here. The address is <span className="door-address">{location.host}</span></p>}
      </div>
      <button className="btn ghost block" onClick={onAnyway}>Try here anyway</button>
    </section>
  );
}

/** What a morning's research looks like, before anyone has to sign in for it. */
function Example() {
  return (
    <section className="card door-example" aria-labelledby="example-head">
      <h2 id="example-head" className="eyebrow">Example · a made-up company</h2>
      <div className="door-example-top">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="title-l">{EXAMPLE.name}</div>
          <p className="muted">100× fit: how much it looks like past big winners, before they grew.</p>
        </div>
        <ScoreRing score={EXAMPLE.fitScore} />
      </div>
      <p>{EXAMPLE.whatTheyDo}</p>
      <dl className="undecided-points">
        <div className="is-win"><dt><Icon name="up" size={16} /> Why it could win</dt><dd>{EXAMPLE.win}</dd></div>
        <div className="is-risk"><dt><Icon name="down" size={16} /> What could go wrong</dt><dd>{EXAMPLE.risk}</dd></div>
      </dl>
      <button className="btn block" onClick={() => setDemo(true)}>Look around the demo first</button>
      <p className="door-note">The whole app with made-up companies. No account needed.</p>
    </section>
  );
}

export function SignInScreen({ unavailable = false, problem, route }: { unavailable?: boolean; problem?: string; route: Route }) {
  const [known] = useState(signedInBefore);
  const [inApp, setInApp] = useState(() => inAppBrowser(navigator.userAgent, isStandalone()));
  const copy = doorCopy(known);
  const link = linkLine(route);

  return (
    <main className="screen door">
      <header className="door-head rise">
        <img src="/icon.svg" alt="" width={56} height={56} />
        <h1 className="title-xl">{copy.title}</h1>
        <p className="body">{copy.body}</p>
        {link && <p className="door-link">{link}</p>}
      </header>

      {unavailable
        ? <p className="card tight muted" style={{ fontSize: 14 }}>Sign-in is being set up. Meanwhile you can explore with demo data.</p>
        : inApp
          ? <OpenInBrowser inApp={inApp} onAnyway={() => setInApp(null)} />
          : <GoogleSignIn problem={problem} />}

      {known && !unavailable
        ? <button className="btn ghost block" onClick={() => setDemo(true)}>Look around the demo</button>
        : <Example />}

      <p className="faint door-foot">Most small companies never grow 100×. This is research to help you think, not financial advice.</p>
    </main>
  );
}
