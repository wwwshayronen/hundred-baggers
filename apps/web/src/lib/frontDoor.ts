import type { Route } from '../app/routes.ts';

/*
 * The sign-in screen's words: what the app is, what went wrong when Google sign-in didn't work, and when Google
 * won't sign you in at all (inside another app). Pure — the browser's name, the code and the connection are passed in.
 */

/* ---------- what it says ---------- */

/** What you were about to open, for someone who followed a link (a notification, a shared address) while signed out. */
export function linkLine(route: Route): string | null {
  switch (route.name) {
    case 'report':
    case 'compare': return 'Sign in to open this research.';
    case 'tips': return 'Sign in to read what Claude found out for you.';
    case 'portfolio':
    case 'checkup':
    case 'sell': return 'Sign in to open your 10.';
    case 'lookback':
    case 'undecided': return 'Sign in to see your calls.';
    default: return null;
  }
}

export interface DoorCopy { title: string; body: string }

/** `known`: someone has signed in on this device before, so no sales talk: they want their things back. */
export function doorCopy(known: boolean): DoorCopy {
  return known
    ? { title: 'Welcome back', body: 'Your 10, your watchlist and your notes are saved in your account.' }
    : {
      title: '100 Baggers Daily',
      body: 'Every morning, Claude explains one small company in plain words: what it does, why it could grow a lot, and why it could fail.',
    };
}

/** The demo's pick in a few lines, so you see what you'd get before you sign in. Kept equal to the demo by a test. */
export const EXAMPLE = {
  ticker: 'NWND',
  name: 'Northwind Labs',
  fitScore: 7.4,
  whatTheyDo: 'Makes an app that tells small trucking companies which roads each truck should take, and charges them a monthly fee per truck.',
  win: 'Customers rarely leave and keep buying more',
  risk: 'A large vendor could launch a cheap “lite” product',
} as const;

/* ---------- when it goes wrong ---------- */

/** Set by us, not Google: you went to Google's page and came back without being signed in. */
export const UNFINISHED = 'app/unfinished';

export interface SignInProblem {
  title: string;
  body: string;
  /** Shown small, only when we can't say more: something to pass on to whoever runs the app. */
  code?: string;
}

/** You closed Google's window yourself, or opened a second one: that's not a problem to report. */
const YOUR_CHOICE = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

/** The code of whatever was thrown. Firebase puts it in `code`; our own errors only have a name. */
export function errorCode(e: unknown): string {
  const { code, name } = (e ?? {}) as { code?: unknown; name?: unknown };
  if (typeof code === 'string' && code) return code;
  return name === 'UnreachableError' ? 'app/unreachable' : 'unknown';
}

/** Why sign-in didn't work and what to do about it; null when there's nothing to say. */
export function signInProblem(code: string, online = true): SignInProblem | null {
  if (YOUR_CHOICE.has(code)) return null;
  if (!online) return { title: 'You’re offline', body: 'Signing in needs a connection. Try again once you’re connected.' };
  switch (code) {
    case UNFINISHED:
    case 'auth/redirect-cancelled-by-user':
      return { title: 'You’re not signed in yet', body: 'Google sign-in didn’t finish. Nothing was changed, so you can just try again.' };
    case 'app/unreachable':
      return { title: 'Couldn’t reach the app', body: 'Check your connection, or try again in a minute.' };
    case 'auth/network-request-failed':
    case 'auth/timeout':
      return { title: 'Couldn’t reach Google', body: 'Check your connection and try again. An ad blocker or a VPN can also get in the way.' };
    case 'auth/internal-error': // what Firebase calls it when Google's own files are blocked, but not only then
      return { title: 'Couldn’t reach Google', body: 'Check your connection and try again. An ad blocker or a VPN can also get in the way. If it keeps happening, pass this code on.', code };
    case 'auth/web-storage-unsupported':
    case 'auth/operation-not-supported-in-this-environment':
      return { title: 'This browser blocks sign-in', body: 'Leave private browsing or allow cookies for this site, then try again. Another browser works too.' };
    case 'auth/too-many-requests':
      return { title: 'Too many tries in a row', body: 'Google wants a short break. Wait a few minutes, then try again.' };
    case 'auth/user-disabled':
      return { title: 'This account is turned off', body: 'Try another Google account.' };
    case 'auth/unauthorized-domain':
      return { title: 'Sign-in doesn’t work from this address', body: 'Open the app from its usual address or its icon on your phone.', code };
    default:
      return { title: 'Google sign-in didn’t work', body: 'Try again in a minute. If it keeps happening, pass this code on to whoever gave you the app.', code };
  }
}

/* ---------- inside another app ---------- */

export interface InApp {
  /** "Instagram", or null when we only know it's some app's built-in browser. */
  app: string | null;
  /** The way out, in the words of this phone. */
  steps: [string, string];
}

const APPS: [RegExp, string][] = [
  [/Instagram/i, 'Instagram'],
  [/FBAN\/Messenger|FB_IAB\/MESSENGER|MessengerForiOS/i, 'Messenger'],
  [/FBAN|FBAV|FB_IAB/, 'Facebook'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/Snapchat/i, 'Snapchat'],
  [/Twitter for|TwitterAndroid/i, 'X'],
  [/MicroMessenger/i, 'WeChat'],
  [/\bLine\//i, 'LINE'],
];

/**
 * Google refuses sign-in in the browser built into other apps ("disallowed_useragent"), where links from a chat often
 * open. Only what a browser says plainly about itself counts; the installed app is never one of these.
 */
export function inAppBrowser(ua: string, standalone: boolean): InApp | null {
  if (standalone) return null;
  const app = APPS.find(([re]) => re.test(ua))?.[1] ?? null;
  if (!app && !/Android.*;\s*wv\)/.test(ua)) return null;
  const ios = /iphone|ipad|ipod/i.test(ua);
  return {
    app,
    steps: [
      'Open the menu, usually ••• or ⋮ in a corner.',
      `Choose “Open in ${ios ? 'Safari' : 'Chrome'}” or “Open in browser”.`,
    ],
  };
}
