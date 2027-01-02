import { describe, expect, it } from 'vitest';
import { demoReport } from '../api/demoData.ts';
import { EXAMPLE, UNFINISHED, doorCopy, errorCode, inAppBrowser, linkLine, signInProblem } from './frontDoor.ts';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const SAFARI = `${IOS} Version/18.1 Mobile/15E148 Safari/604.1`;
const CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';

describe('signInProblem', () => {
  it('says nothing when you closed Google’s window yourself', () => {
    for (const c of ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']) {
      expect(signInProblem(c)).toBeNull();
      expect(signInProblem(c, false)).toBeNull();
    }
  });
  it('never shows Firebase’s own wording, and gives a code only when we can’t say more', () => {
    for (const c of ['auth/network-request-failed', 'auth/web-storage-unsupported', 'auth/too-many-requests', 'auth/user-disabled', 'app/unreachable', UNFINISHED]) {
      const p = signInProblem(c)!;
      expect(`${p.title} ${p.body}`).not.toMatch(/firebase|auth\//i);
      expect(p.code).toBeUndefined();
    }
    expect(signInProblem('auth/internal-error')?.code).toBe('auth/internal-error');
    expect(signInProblem('auth/unauthorized-domain')?.code).toBe('auth/unauthorized-domain');
    expect(signInProblem('auth/some-new-code')?.code).toBe('auth/some-new-code');
  });
  it('blames the connection when there is none', () => {
    expect(signInProblem('auth/internal-error', false)?.title).toBe('You’re offline');
  });
  it('reads the code of anything thrown', () => {
    expect(errorCode({ code: 'auth/timeout' })).toBe('auth/timeout');
    expect(errorCode(Object.assign(new Error('x'), { name: 'UnreachableError' }))).toBe('app/unreachable');
    expect(errorCode(undefined)).toBe('unknown');
  });
});

describe('inAppBrowser', () => {
  it('leaves real browsers and the installed app alone', () => {
    for (const ua of [SAFARI, CHROME, `${IOS} CriOS/131.0 Mobile/15E148 Safari/604.1`, `${IOS} Mobile/15E148`]) expect(inAppBrowser(ua, false)).toBeNull();
    expect(inAppBrowser(WEBVIEW, true)).toBeNull();
  });
  it('knows the app you’re in and the browser to open', () => {
    expect(inAppBrowser(`${IOS} Mobile/15E148 Instagram 358.0`, false)).toMatchObject({ app: 'Instagram', steps: [expect.anything(), expect.stringContaining('Safari')] });
    expect(inAppBrowser(`${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]`, false)?.app).toBe('Facebook');
    expect(inAppBrowser(`${IOS} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/490.0]`, false)?.app).toBe('Messenger');
    expect(inAppBrowser(WEBVIEW, false)).toMatchObject({ app: null, steps: [expect.anything(), expect.stringContaining('Chrome')] });
  });
});

describe('the page itself', () => {
  it('shows the demo’s own pick', () => {
    expect(EXAMPLE).toEqual({
      ticker: demoReport.ticker, name: demoReport.name, fitScore: demoReport.fitScore, whatTheyDo: demoReport.whatTheyDo,
      win: demoReport.bull[0], risk: demoReport.bear[0],
    });
  });
  it('says both sides to a newcomer, and skips the pitch for someone coming back', () => {
    expect(doorCopy(false).body).toMatch(/why it could fail/);
    expect(doorCopy(true).title).toBe('Welcome back');
  });
  it('names what a link was about to open', () => {
    expect(linkLine({ name: 'report', id: 'x' })).toMatch(/this research/);
    expect(linkLine({ name: 'today' })).toBeNull();
    expect(linkLine({ name: 'setup' })).toBeNull();
  });
});
