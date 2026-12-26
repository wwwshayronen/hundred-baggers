/// <reference lib="webworker" />
/**
 * Service worker: keeps the whole app on the phone so it opens fast and without a connection,
 * and shows the 9:00 push notification.
 */
declare const self: ServiceWorkerGlobalScope;
export {};

/**
 * One release of the app, filled in by the build (vite.config.ts): a new release is a new sw.js, which downloads
 * everything first and only then replaces the old copy. Without a build (local preview) the list stays empty.
 */
const VERSION = '__HB_VERSION__';
const FILES = '__HB_PRECACHE__'.split(',').filter((f) => f.startsWith('/'));
const SHELL = `hb-shell-${VERSION}`;
const DATA = 'hb-data-v1';

/** How long to wait for the network when the phone already has a copy that works. */
const PATIENCE = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then(async (c) => {
      // The page itself must be this release's, never the browser's older copy.
      await c.add(new Request('/', { cache: 'reload' }));
      await c.addAll(['/manifest.webmanifest', '/icon.svg', '/fonts/inter-latin-v5.woff2', ...FILES]);
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, DATA].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** The network's answer, or our copy when there's no connection — or a connection so weak it would keep you waiting. */
async function networkOrCopy(network: Promise<Response>, copy: () => Promise<Response | undefined>): Promise<Response> {
  const slow = new Promise<'slow'>((r) => setTimeout(() => r('slow'), PATIENCE));
  const first = await Promise.race([network.catch(() => null), slow]);
  if (first instanceof Response && first.status < 500) return first;
  return (await copy()) ?? network;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Google sign-in's own pages: never ours to answer.
  if (url.pathname.startsWith('/__/')) return;

  // API: network first, else the last copy, so the app starts without a connection.
  if (url.pathname.startsWith('/api/')) {
    const network = fetch(req);
    // Kept even when it arrives after we stopped waiting for it: the next start has the newer answer.
    event.waitUntil(network.then(async (res) => {
      if (!res.ok) return;
      const copy = res.clone();
      await (await caches.open(DATA)).put(req, copy);
    }).catch(() => undefined));
    event.respondWith(networkOrCopy(network, () => caches.match(req)));
    return;
  }

  // Files whose name changes with their content: our copy first. Only a real file is kept, never an error page.
  if (/^\/(assets|fonts)\//.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => hit ?? fetch(req).then((res) => {
        if (res.ok && !res.headers.get('content-type')?.includes('text/html')) {
          const copy = res.clone();
          void caches.open(SHELL).then((c) => c.put(req, copy));
        }
        return res;
      })),
    );
  } else if (req.mode === 'navigate') {
    event.respondWith(networkOrCopy(fetch(req), () => caches.match('/')));
  }
});

interface PushPayload { title: string; body: string; url?: string; tag?: string }

self.addEventListener('push', (event) => {
  const data: PushPayload = event.data?.json() ?? { title: '100 Baggers Daily', body: 'Your research is ready.' };
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag ?? 'daily-report',
      data: { url: data.url ?? '/#/today' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data as { url: string }).url, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (wins) => {
      const win = wins.find((w) => w.url.startsWith(self.location.origin));
      if (win) {
        await win.focus();
        return void win.navigate(target);
      }
      await self.clients.openWindow(target);
    }),
  );
});
