import { cert, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { config } from './config.ts';

let app: App | null = null;

/** Null until FIREBASE_SERVICE_ACCOUNT is set — the server still serves the app meanwhile. */
export function firebase(): { db: Firestore; auth: ReturnType<typeof getAuth> } | null {
  if (!config.serviceAccount) return null;
  app ??= initializeApp({
    credential: cert({
      projectId: config.serviceAccount.project_id,
      clientEmail: config.serviceAccount.client_email,
      privateKey: config.serviceAccount.private_key.replace(/\\n/g, '\n'),
    }),
  });
  return { db: getFirestore(app), auth: getAuth(app) };
}

/** Firestore paths, shared with firestore.rules. */
export const paths = {
  report: (id: string) => `reports/${id}`,
  daily: (date: string) => `daily/${date}`,
  ingestMeta: 'meta/ingest',
  deepDiveRequests: 'deepDiveRequests',
  tipAnswers: 'tipAnswers', // tipAnswers/{key} — server only (no client rule); requests live at users/{uid}/tips/{key}
  tips: 'tips', // collection-group id of users/{uid}/tips
  pushSubs: 'pushSubs', // users/{uid}/pushSubs/{id}
};
