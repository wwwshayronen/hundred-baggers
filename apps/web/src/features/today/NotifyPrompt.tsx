import { useEffect, useState } from 'react';
import { enablePush, pushState, type PushState } from '../../lib/push.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

/** Nudges the user to turn on the 9:00 notification; hides once on. */
export function NotifyPrompt({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<PushState | null>(null);
  const toast = useToast();
  useEffect(() => void pushState().then(setState), []);

  if (!state || (state === 'on' && compact) || state === 'unsupported') return null;

  const copy: Record<Exclude<PushState, 'unsupported'>, string> = {
    'needs-install': 'On iPhone: tap Share → “Add to Home Screen”, open the app from there, then turn on notifications.',
    denied: 'Notifications are blocked. Turn them on for this app in your phone’s settings.',
    off: 'Get a notification at 9:00 when today’s research is ready.',
    on: 'Notifications are on. Your research arrives every morning at 9:00.',
  };

  const enable = async () => {
    try {
      setState(await enablePush());
      toast('You’re set — see you at 9:00');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div className="card tight row" style={{ alignItems: 'flex-start' }}>
      <span className="check-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}><Icon name="bell" size={16} /></span>
      <div style={{ flex: 1 }}>
        <p style={{ fontSize: 14 }}>{copy[state]}</p>
        {state === 'off' && <button className="btn small primary" style={{ marginTop: 10 }} onClick={enable}>Turn on 9:00 notification</button>}
      </div>
    </div>
  );
}
