import { useEffect, useState } from 'react';
import { href } from '../app/router.ts';
import { loadErrorCopy } from '../lib/loadError.ts';
import { useOnline } from '../lib/online.ts';
import { Icon } from './Icon.tsx';

/**
 * Shown in place of anything that couldn't load, so a bad connection never looks like an empty account.
 * It also loads by itself when the connection is back (see `useResource`).
 */
export function LoadError({ what, error, onRetry, safe }: {
  /** "your 10", "today’s research"… — finishes "Couldn’t load …". */
  what: string; error: Error; onRetry: () => void;
  /** What the reader might fear is gone, e.g. "Your stocks and notes are safe". */
  safe?: string;
}) {
  const online = useOnline();
  const copy = loadErrorCopy(what, error, online, safe);
  const [trying, setTrying] = useState(false);
  // Every failed try brings a new error: ready for another one.
  useEffect(() => setTrying(false), [error]);
  return (
    <section className="card load-error" role="alert">
      <span className="load-error-icon" aria-hidden="true"><Icon name={copy.canRetry ? 'cloudOff' : 'search'} size={22} /></span>
      <h2 className="title-m">{copy.title}</h2>
      <p className="muted">{copy.body}</p>
      {copy.canRetry
        ? <button className="btn" onClick={() => { setTrying(true); onRetry(); }} aria-disabled={trying}>{trying ? 'Trying…' : 'Try again'}</button>
        : <a className="btn" href={href({ name: 'history' })}>See all research</a>}
    </section>
  );
}
