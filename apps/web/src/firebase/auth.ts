import { useEffect, useState } from 'react';
import {
  GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { getFb } from './client.ts';

export type AuthState =
  | { status: 'loading' }
  | { status: 'unavailable' } // server has no Firebase config yet
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: User };

const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  useEffect(() => {
    let unsub = () => {};
    void getFb().then((fb) => {
      if (!fb) return setState({ status: 'unavailable' });
      void getRedirectResult(fb.auth).catch(() => undefined);
      unsub = onAuthStateChanged(fb.auth, (user) => setState(user ? { status: 'signed-in', user } : { status: 'signed-out' }));
    });
    return () => unsub();
  }, []);
  return state;
}

/** Popup in the browser; full-page redirect inside the installed app (popups are unreliable there). */
export async function signInWithGoogle(): Promise<void> {
  const fb = await getFb();
  if (!fb) throw new Error('Sign-in isn’t set up on the server yet');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  if (isStandalone()) return signInWithRedirect(fb.auth, provider);
  try {
    await signInWithPopup(fb.auth, provider);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      return signInWithRedirect(fb.auth, provider);
    }
    if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') throw e;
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
