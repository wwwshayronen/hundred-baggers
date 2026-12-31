import { useEffect, useState } from 'react';
import { inAppBrowser } from './frontDoor.ts';
import { storage } from './storage.ts';

/** Chrome/Edge/Samsung fire this when the PWA is installable. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode = 'prompt' | 'ios' | null;

const DISMISS_KEY = 'hb.installDismissedAt';
const SNOOZE_MS = 7 * 864e5;

const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isIosSafari = () => isIos() && !/crios|fxios|edgios|opios/i.test(navigator.userAgent);

// Captured as early as possible: the event can fire before React mounts.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as BeforeInstallPromptEvent;
  listeners.forEach((l) => l());
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  listeners.forEach((l) => l());
});

function currentMode(): InstallMode {
  if (isStandalone()) return null;
  if (inAppBrowser(navigator.userAgent, false)) return null; // there's no Home Screen button inside another app
  if (Date.now() - storage.get(DISMISS_KEY, 0) < SNOOZE_MS) return null;
  if (deferred) return 'prompt';
  if (isIosSafari()) return 'ios';
  return null;
}

/** Which install hint to show in a browser tab, if any. */
export function useInstall() {
  const [mode, setMode] = useState<InstallMode>(currentMode);
  useEffect(() => {
    const update = () => setMode(currentMode());
    listeners.add(update);
    return () => void listeners.delete(update);
  }, []);

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    setMode(null);
  };

  const dismiss = () => {
    storage.set(DISMISS_KEY, Date.now());
    setMode(null);
  };

  return { mode, install, dismiss };
}
