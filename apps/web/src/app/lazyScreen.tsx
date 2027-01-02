import { useEffect, useState, type ComponentType } from 'react';
import { href } from './router.ts';
import { reloadOnce } from '../lib/freshStart.ts';
import { isOnline } from '../lib/online.ts';
import { Icon } from '../ui/Icon.tsx';
import { LoadError } from '../ui/LoadError.tsx';

/**
 * A screen whose code arrives when it's needed, so the app itself opens fast. Once here it draws at once, with no
 * flash in between (unlike React.lazy, which always waits a moment). `warmScreens` fetches the rest after the first
 * screen is up, so in practice you only wait if you tap within the first second or two.
 */
export type LazyScreen<C> = C & { fetchCode: () => Promise<unknown> };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any screen, whatever it needs to be told
type AnyScreen = ComponentType<any>;

const all: (() => Promise<unknown>)[] = [];

export function lazyScreen<C extends AnyScreen>(load: () => Promise<C>): LazyScreen<C> {
  let Ready: AnyScreen | null = null;
  let coming: Promise<unknown> | null = null;
  const fetchCode = () => (coming ??= load().then((c) => { Ready = c; }, (e: unknown) => { coming = null; throw e; }));
  all.push(fetchCode);

  function Screen(props: object) {
    const [, setHere] = useState(!!Ready);
    const [error, setError] = useState<Error | null>(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
      if (Ready) return;
      let alive = true;
      fetchCode().then(
        () => { if (alive) { setError(null); setHere(true); } },
        (e: Error) => {
          // A release since you opened the app takes the old files away: starting again brings the new ones.
          if (alive && !(isOnline() && reloadOnce())) setError(e);
        },
      );
      return () => { alive = false; };
    }, [attempt]);
    if (Ready) return <Ready {...props} />;
    if (error) return (
      <main className="screen">
        {/* Some screens have no tab bar: never leave someone without a way out. */}
        <header><a className="icon-btn" href={href({ name: 'today' })} aria-label="Back to Today"><Icon name="back" /></a></header>
        <LoadError what="this screen" error={error} onRetry={() => setAttempt((n) => n + 1)} />
      </main>
    );
    return <main className="screen" aria-busy="true"><div className="skeleton" style={{ height: 60 }} /><div className="skeleton" style={{ height: 420 }} /></main>;
  }
  return Object.assign(Screen, { fetchCode }) as unknown as LazyScreen<C>;
}

/** Fetches every screen's code, one at a time, once the first screen has had the connection to itself. */
export async function warmScreens() {
  for (const fetchCode of all) {
    try { await fetchCode(); } catch { return; } // bad connection: each screen asks again when opened
  }
}
