/// <reference lib="webworker" />
/**
 * Service worker: offline app shell, last report cached for offline reading,
 * and the 9:00 push notification.
 */
declare const self: ServiceWorkerGlobalScope;
export {};

const SHELL = 'hb-shell-v1';
const DATA = 'hb-data-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon.svg'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, DATA].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // API: network first, fall back to the last copy so reports read offline.
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(DATA).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) ?? Response.error()),
    );
    return;
  }

  // Hashed assets: cache first. Navigations: network, then cached shell.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit ?? fetch(req).then((res) => {
        const copy = res.clone();
        void caches.open(SHELL).then((c) => c.put(req, copy));
        return res;
      })),
    );
  } else if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => (await caches.match('/')) ?? Response.error()));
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
