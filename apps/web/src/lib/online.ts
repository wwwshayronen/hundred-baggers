import { useSyncExternalStore } from 'react';

export const isOnline = () => navigator.onLine !== false;

const subscribe = (l: () => void) => {
  window.addEventListener('online', l);
  window.addEventListener('offline', l);
  return () => { window.removeEventListener('online', l); window.removeEventListener('offline', l); };
};

/** False while the phone says it has no connection. */
export const useOnline = () => useSyncExternalStore(subscribe, isOnline, () => true);
