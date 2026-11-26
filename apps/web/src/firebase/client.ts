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

/**
 * Firebase is configured at runtime from the server (no rebuild needed when keys change).
 * Resolves null when the server has no Firebase config yet → the app offers the demo.
 */
export function getFb(): Promise<Fb | null> {
  ready ??= (async () => {
    try {
      const res = await fetch('/api/public/config');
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
  return ready;
}
