import { storage } from '../lib/storage.ts';
import type { Api } from './types.ts';

export interface Connection {
  /** Empty = same origin (the server also hosts the PWA). */
  base: string;
  token: string;
}

export const getConnection = (): Connection => storage.get('hb.connection', { base: '', token: '' });
export const setConnection = (c: Connection) => storage.set('hb.connection', c);

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { base, token } = getConnection();
  const res = await fetch(`${base}/api${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const ct = res.headers.get('content-type') ?? '';
  if (!ct.includes('application/json')) throw new ApiError('No server found', 0);
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new ApiError(body.error ?? res.statusText, res.status);
  return body;
}

const post = <T>(path: string, body?: unknown) => call<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) });

export const httpApi: Api = {
  today: () => call('/today'),
  reports: () => call('/reports'),
  report: (id) => call(`/reports/${encodeURIComponent(id)}`),
  decide: (id, d) => post(`/reports/${encodeURIComponent(id)}/decision`, d),
  portfolio: () => call('/portfolio'),
  removeHolding: (slot) => call(`/portfolio/${slot}`, { method: 'DELETE' }),
  settings: () => call('/settings'),
  saveSettings: (patch) => call('/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  pushKey: () => call('/push/public-key'),
  subscribe: (sub) => post('/push/subscribe', sub),
  testPush: () => post('/push/test'),
  runResearch: () => post('/research/run'),
};
