import { useEffect, useState } from 'react';
import type { MorningChoice } from '@hb/shared';
import { api, invalidate } from '../../api/index.ts';
import { enablePush, pushState, type PushState } from '../../lib/push.ts';
import { href } from '../../app/router.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

/** Nudges the user to turn on the 9:00 notification; hides once on. */
export function NotifyPrompt({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<PushState | null>(null);
  const toast = useToast();
  useEffect(() => void pushState().then(setState), []);

  if (!state || (state === 'on' && compact) || state === 'unsupported') return null;

  const copy: Record<Exclude<PushState, 'unsupported'>, string> = {
    'needs-install': 'On iPhone, add the app to your home screen to get the 9:00 notification.',
    denied: 'Notifications are blocked, so the 9:00 research can’t reach you. It takes a few taps to undo.',
    off: 'Get a notification at 9:00 when your research is ready — or only when it’s about your stocks and questions.',
    on: 'Notifications are on. Your research arrives every morning at 9:00.',
  };

  const enable = async (choice?: MorningChoice) => {
    try {
      const next = await enablePush();
      setState(next);
      if (next !== 'on') { toast('Notifications were blocked on this device'); return; }
      if (choice) { await api.saveMorningChoice(choice); invalidate('morning-choice'); }
      toast(choice === 'mine' ? 'You’re set — only what’s yours, at 9:00' : 'You’re set — see you at 9:00');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div className="card tight row" style={{ alignItems: 'flex-start' }}>
      <span className="check-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}><Icon name="bell" size={16} /></span>
      <div style={{ flex: 1 }}>
        <p style={{ fontSize: 14 }}>{copy[state]}</p>
        {state === 'off' && (
          <div className="row notify-prompt-actions">
            <button className="btn small primary" onClick={() => void enable()}>Turn on 9:00 notification</button>
            <button className="btn small ghost" onClick={() => void enable('mine')}>Only what’s mine</button>
          </div>
        )}
        {(state === 'denied' || state === 'needs-install') && (
          <a className="btn small ghost" style={{ marginTop: 10 }} href={href({ name: 'setup', section: 'notify' })}>
            {state === 'denied' ? 'How to turn them back on' : 'Show me how'}<Icon name="chevron" size={14} />
          </a>
        )}
      </div>
    </div>
  );
}
