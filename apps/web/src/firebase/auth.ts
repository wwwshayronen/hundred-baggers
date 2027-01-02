import { useEffect, useState } from 'react';
import {
  GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { UNFINISHED, errorCode } from '../lib/frontDoor.ts';
import { storage } from '../lib/storage.ts';
import { getFb, type Fb } from './client.ts';

export type AuthState =
  | { status: 'loading' }
  | { status: 'unreachable'; error: Error; retry: () => void } // couldn't ask the server at all
  | { status: 'unavailable' } // server has no Firebase config yet
  /** `problem`: you came back from Google's page without being signed in, and why (a code for `signInProblem`). */
  | { status: 'signed-out'; problem?: string }
  | { status: 'signed-in'; user: User };

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const KNOWN_KEY = 'hb.signedInBefore';
/** Someone has signed in on this device before. */
export const signedInBefore = () => storage.get(KNOWN_KEY, false);

/**
 * Inside the installed app, signing in leaves for Google's page and starts the app again. This note (kept for this
 * window only) says we left, and from which screen, so coming back without an account isn't met with silence.
 */
const LEFT_KEY = 'hb.leftToSignIn';
const noteLeaving = () => { try { sessionStorage.setItem(LEFT_KEY, location.hash || '#/today'); } catch { /* then we just can't tell */ } };
function takeLeaving(): string | null {
  try {
    const from = sessionStorage.getItem(LEFT_KEY);
    sessionStorage.removeItem(LEFT_KEY);
    return from;
  } catch {
    return null;
  }
}

/** How the trip to Google's page ended; asked once per start of the app. Null: fine, or there was no trip. */
let trip: Promise<string | null> | null = null;
function tripProblem(fb: Fb): Promise<string | null> {
  trip ??= (async () => {
    const from = takeLeaving();
    if (from && !location.hash) location.hash = from;
    try {
      const result = await getRedirectResult(fb.auth);
      await fb.auth.authStateReady();
      return from && !result && !fb.auth.currentUser ? UNFINISHED : null;
    } catch (e) {
      return from ? errorCode(e) : null;
    }
  })();
  return trip;
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const retry = () => setAttempt((n) => n + 1);
    let unsub = () => {};
    void getFb().then((fb) => {
      if (!alive) return;
      if (!fb) return setState({ status: 'unavailable' });
      void tripProblem(fb).then((problem) => {
        if (alive && problem) setState((s) => (s.status === 'signed-in' ? s : { status: 'signed-out', problem }));
      });
      unsub = onAuthStateChanged(fb.auth, (user) => {
        if (!user) return setState((s) => (s.status === 'signed-out' ? s : { status: 'signed-out' }));
        trip = Promise.resolve(null); // signed in after all: an old problem must not come back after signing out
        storage.set(KNOWN_KEY, true);
        setState({ status: 'signed-in', user });
      });
    }).catch((error: Error) => {
      if (!alive) return;
      setState({ status: 'unreachable', error, retry });
      window.addEventListener('online', retry);
    });
    return () => { alive = false; unsub(); window.removeEventListener('online', retry); };
  }, [attempt]);
  return state;
}

async function leaveForGoogle(fb: Fb, provider: GoogleAuthProvider): Promise<void> {
  noteLeaving();
  try {
    await signInWithRedirect(fb.auth, provider);
  } catch (e) {
    takeLeaving(); // we never left
    throw e;
  }
}

/** Popup in the browser; full-page redirect inside the installed app (popups are unreliable there). */
export async function signInWithGoogle(): Promise<void> {
  const fb = await getFb();
  if (!fb) throw new Error('Sign-in isn’t set up on the server yet');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  if (isStandalone()) return leaveForGoogle(fb, provider);
  try {
    await signInWithPopup(fb.auth, provider);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      return leaveForGoogle(fb, provider);
    }
    throw e; // closing Google's window is an error too: `signInProblem` knows it's nothing to report
  }
}

export async function signOut() {
  const fb = await getFb();
  if (fb) await fbSignOut(fb.auth);
}

export async function currentUser(): Promise<User> {
  const fb = await getFb();
  const user = fb?.auth.currentUser;
  if (!user) throw new Error('Not signed in');
  return user;
}
