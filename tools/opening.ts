/**
 * Checks that the built app opens: quickly, without a connection, on a connection that hangs, and across a new release.
 *   node tools/opening.ts <webDist> <outDir>
 * Runs the server's own file serving (apps/server/src/http/staticFiles.ts) and the real service worker.
 */
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { staticFiles } from '../apps/server/src/http/staticFiles.ts';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const fromServer = createRequire(new URL('../apps/server/package.json', import.meta.url));
const { serve } = fromServer('@hono/node-server');
const { Hono } = fromServer('hono');

const [dist = 'apps/web/dist', out = '/tmp/hb-shots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(path.join(tmpdir(), 'hb-opening-'));

/** The same app as another release: every code file has a new name, and the old names are gone. */
function nextRelease(from: string, to: string) {
  cpSync(from, to, { recursive: true });
  for (const f of readdirSync(to, { recursive: true, encoding: 'utf8' })) if (/\.(br|gz)$/.test(f)) rmSync(path.join(to, f));
  const names = readdirSync(`${to}/assets`).map((f) => [f, f.replace(/\.(js|css)$/, 'R2.$1')] as const);
  for (const [a, b] of names) renameSync(`${to}/assets/${a}`, `${to}/assets/${b}`);
  for (const f of ['index.html', 'sw.js', ...names.map(([, b]) => `assets/${b}`)]) {
    let text = readFileSync(`${to}/${f}`, 'utf8');
    for (const [a, b] of names) text = text.replaceAll(a, b);
    if (f === 'sw.js') text = text.replace(/hb-shell-/, 'hb-shell-r2');
    writeFileSync(`${to}/${f}`, text);
  }
}
const release1 = path.resolve(dist);
const release2 = path.join(tmp, 'r2');
nextRelease(release1, release2);

let live = staticFiles(release1);
let hang = false;
let letGo: (() => void)[] = [];
const seen: string[] = [];
const app = new Hono();
app.use('*', async (c: { req: { path: string } }, next: () => Promise<void>) => {
  seen.push(c.req.path);
  if (hang) await new Promise<void>((r) => letGo.push(r)); // a connection that's there but never answers
  await next();
});
app.get('/api/public/config', (c: { json: (v: unknown) => Response }) => c.json({ firebase: null, vapidPublicKey: null }));
app.get('/__/auth/handler', (c: { html: (v: string) => Response }) => c.html('<h1>Google sign-in</h1>'));
app.all('*', (c: { req: { raw: Request } }) => live.fetch(c.req.raw));
const server = serve({ fetch: app.fetch, port: 0 });
await new Promise((r) => server.once('listening', r));
const url = `http://localhost:${(server.address() as AddressInfo).port}`;

// --- What goes over the wire
const script = readdirSync(`${release1}/assets`).find((f) => /^main-.*\.js$/.test(f))!;
const get = (p: string, encoding = 'gzip, br') => fetch(url + p, { headers: { 'accept-encoding': encoding } });
for (const encoding of ['br', 'gzip']) {
  const res = await get(`/assets/${script}`, encoding);
  assert.equal(res.headers.get('content-encoding'), encoding, `scripts go out as ${encoding}`);
  assert.equal(await res.text(), readFileSync(`${release1}/assets/${script}`, 'utf8'), `${encoding} unpacks to the same script`);
}
assert.equal((await get(`/assets/${script}`, 'identity')).headers.get('content-encoding'), null);
assert.match((await get(`/assets/${script}`)).headers.get('cache-control')!, /immutable/);
for (const p of ['/', '/index.html', '/sw.js', '/manifest.webmanifest', '/some/old/link']) {
  assert.equal((await get(p)).headers.get('cache-control'), 'no-cache', `${p} is checked on every open`);
}
const gone = await get('/assets/main-gone.js');
assert.equal(gone.status, 404, 'a file from an older release is a clear 404, not the page');
assert.equal(gone.headers.get('cache-control'), 'no-store');

// --- How much has to arrive before Today shows
const packed = (f: string) => readFileSync(`${release1}${f}.br`).length;
const html = readFileSync(`${release1}/index.html`, 'utf8');
const needed = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]!);
const kb = Math.round(needed.reduce((n, f) => n + packed(f), 0) / 1024);
console.log(`  opening Today needs ${needed.length} files, ${kb} KB`);
assert.ok(kb < 400, `opening the app takes ${kb} KB; keep it under 400 (is a screen imported directly again?)`);

const browser = await chromium.launch();
const errors: string[] = [];
async function phone() {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    if (location.protocol === 'about:') return;
    localStorage.setItem('hb.demo', 'true');
    localStorage.setItem('hb.installDismissedAt', String(Date.now()));
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e: Error) => errors.push(e.message));
  return { ctx, page };
}
const skipIntro = async (page: { getByRole: (r: string, o: object) => { click: () => Promise<void> } }) => {
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Start exploring' }).click();
};
const caches = (page: { evaluate: <T>(f: () => Promise<T>) => Promise<T> }) =>
  page.evaluate(async () => {
    const names = (await globalThis.caches.keys()).filter((k) => k.startsWith('hb-shell'));
    return Promise.all(names.map(async (n) => ({ n, files: (await (await globalThis.caches.open(n)).keys()).map((r) => new URL(r.url).pathname) })));
  });
async function until(what: string, f: () => Promise<boolean>) {
  for (let i = 0; i < 100; i++) { if (await f().catch(() => false)) return; await new Promise((r) => setTimeout(r, 150)); }
  assert.fail(`waited too long: ${what}`);
}
const tab = (page: any, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });

try {
  // --- One visit is enough to have the whole app without a connection
  const { ctx, page } = await phone();
  await page.goto(`${url}/#/today`);
  await skipIntro(page);
  const files = readdirSync(`${release1}/assets`).filter((f) => /\.(js|css)$/.test(f));
  await until('the service worker keeps every file', async () => {
    const [shell] = await caches(page);
    return !!shell && files.every((f) => shell.files.includes(`/assets/${f}`));
  });
  await until('the service worker is in charge', () => page.evaluate(() => !!navigator.serviceWorker.controller));
  await ctx.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Today’s pick' }).waitFor();
  await tab(page, 'Simulate').click(); // never opened before
  await page.getByRole('heading', { name: 'What could my 10 become?' }).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/opening-offline.png` });
  await ctx.setOffline(false);

  // --- Google sign-in's page is never answered by our copy
  await page.goto(`${url}/__/auth/handler`);
  await page.getByRole('heading', { name: 'Google sign-in' }).waitFor();

  // --- A connection that never answers: the copy opens after a short wait
  await page.goto('about:blank');
  hang = true;
  const start = Date.now();
  await page.goto(`${url}/#/today`);
  await page.getByRole('heading', { name: 'Today’s pick' }).waitFor();
  console.log(`  on a connection that never answers, Today shows after ${((Date.now() - start) / 1000).toFixed(1)}s`);
  hang = false;
  letGo.forEach((r) => r());
  letGo = [];

  // --- A new release: it takes over, and the old copy goes
  live = staticFiles(release2);
  await page.goto('about:blank');
  await page.goto(`${url}/#/today`);
  await page.getByRole('heading', { name: 'Today’s pick' }).waitFor();
  await until('only the new release is kept', async () => {
    const shells = await caches(page);
    return shells.length === 1 && shells[0]!.n.startsWith('hb-shell-r2') && shells[0]!.files.every((f) => !f.startsWith('/assets/') || /R2\./.test(f));
  });
  await ctx.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Today’s pick' }).waitFor();
  await ctx.close();

  // --- A release lands while the app is open, before the other screens arrived: the tap still gets there
  live = staticFiles(release1);
  const open = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce', serviceWorkers: 'block' });
  const p2 = await open.newPage();
  p2.on('pageerror', (e: Error) => errors.push(e.message));
  await p2.clock.install(); // time stands still, so the other screens aren't fetched ahead
  await p2.addInitScript(() => localStorage.setItem('hb.demo', 'true'));
  await p2.goto(`${url}/#/today`);
  await skipIntro(p2);
  live = staticFiles(release2);
  await tab(p2, 'Simulate').click();
  await p2.getByRole('heading', { name: 'What could my 10 become?' }).waitFor();
  assert.ok(seen.some((p) => /SimulateScreen.*R2\.js/.test(p)), 'it started again with the new release');

  // --- The screen's file can't be had at all: it says so, with a way to try again, and never reloads in a loop
  await p2.route(/HistoryScreen/, (r: { abort: () => void }) => r.abort());
  const opens = () => seen.filter((p) => p === '/').length;
  const before = opens();
  await tab(p2, 'History').click();
  await p2.getByText('Couldn’t load this screen').waitFor();
  assert.ok(opens() - before <= 1, 'no reload loop');
  await p2.getByRole('link', { name: 'Back to Today' }).waitFor();
  await p2.screenshot({ path: `${out}/opening-failed.png` });
  await p2.unroute(/HistoryScreen/);
  await p2.getByRole('button', { name: 'Try again' }).click();
  await p2.getByRole('heading', { name: 'History', exact: true }).waitFor();
  assert.deepEqual(errors, [], 'no page errors');
  console.log('✓ the app opens: compressed, offline, on a hanging connection, and across a release');
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections?.();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(0);
