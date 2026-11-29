import path from 'node:path';

/**
 * Parses a JSON env var, tolerating the usual copy-paste damage:
 * wrapping quotes, base64, a JSON string containing JSON, real line breaks
 * inside string values (e.g. the private key). Never throws: a bad value is
 * logged (without its contents) and treated as missing so the app keeps serving.
 */
function json<T>(name: string): T | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const attempts: (() => unknown)[] = [
    () => JSON.parse(raw),
    () => JSON.parse(raw.replace(/^['"`]|['"`]$/g, '')),
    () => JSON.parse(Buffer.from(raw, 'base64').toString('utf8')),
    // Literal newlines inside "..." values → \n
    () => JSON.parse(raw.replace(/"(?:[^"\\]|\\.)*"/gs, (str) => str.replace(/\r?\n/g, '\\n'))),
  ];
  for (const attempt of attempts) {
    try {
      let v = attempt();
      if (typeof v === 'string') v = JSON.parse(v); // JSON-encoded JSON
      if (v && typeof v === 'object') return v as T;
    } catch {
      /* try the next shape */
    }
  }
  console.error(`[config] ${name} is set but isn't valid JSON (length ${raw.length}, starts with ${JSON.stringify(raw.slice(0, 1))}) — ignoring it`);
  return null;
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
