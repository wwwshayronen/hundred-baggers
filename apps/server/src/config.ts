import path from 'node:path';

function json<T>(name: string): T | null {
  const raw = process.env[name];
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`${name} is not valid JSON`);
  }
}

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export const config = {
  port: Number(process.env.PORT ?? 8787),
  webDist: process.env.WEB_DIST ?? path.resolve('../web/dist'),
  /** Daily research drops committed by the scheduled Claude run. */
  researchDir: process.env.RESEARCH_DIR ?? path.resolve('../../research'),

  /** Service account JSON (Firebase console → Project settings → Service accounts). */
  serviceAccount: json<{ project_id: string; client_email: string; private_key: string }>('FIREBASE_SERVICE_ACCOUNT'),
  /** Public web config (Project settings → Your apps). Served to the PWA at runtime. */
  webConfig: json<FirebaseWebConfig>('FIREBASE_WEB_CONFIG'),

  push: {
    publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
    privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
    subject: process.env.VAPID_SUBJECT ?? 'mailto:you@example.com',
  },
  notifyAt: process.env.NOTIFY_AT ?? '09:00',
  timezone: process.env.NOTIFY_TZ ?? 'Asia/Jerusalem',
};
