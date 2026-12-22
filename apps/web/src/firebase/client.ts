import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore';

export interface PublicConfig {
  firebase: Record<string, string> | null;
  vapidPublicKey: string | null;
}

export interface Fb {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  vapidPublicKey: string | null;
}

let ready: Promise<Fb | null> | null = null;

/** The server didn't answer (no connection, or it's restarting) — not the same as "sign-in isn't set up". */
export class UnreachableError extends Error {
  constructor() { super('Can’t reach the app right now — check your connection and try again'); this.name = 'UnreachableError'; }
}

/** One quiet second try covers a server that's restarting for a new version. */
async function fetchConfig(): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch('/api/public/config');
      if (res.status < 500) return res;
    } catch { /* no answer at all */ }
    if (attempt) throw new UnreachableError();
    await new Promise((r) => setTimeout(r, 1200));
  }
}

/**
 * Firebase is configured at runtime from the server (no rebuild needed when keys change).
 * Resolves null when the server has no Firebase config yet → the app offers the demo.
 * Rejects with UnreachableError when the server can't be reached; the next call tries again.
 */
export function getFb(): Promise<Fb | null> {
  ready ??= (async () => {
    const res = await fetchConfig();
    try {
      if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null;
      const cfg = (await res.json()) as PublicConfig;
      if (!cfg.firebase) return null;
      const app = initializeApp(cfg.firebase);
      const db = initializeFirestore(app, {
        // Reports stay readable offline inside the installed app.
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
      return { app, auth: getAuth(app), db, vapidPublicKey: cfg.vapidPublicKey };
    } catch {
      return null;
    }
  })();
  ready.catch(() => { ready = null; });
  return ready;
}
