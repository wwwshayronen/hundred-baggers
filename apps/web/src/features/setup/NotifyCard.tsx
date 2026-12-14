import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, useDemo, useResource } from '../../api/index.ts';
import { useAuth } from '../../firebase/auth.ts';
import { localNotifyTime, notifyStatus, platformOf, previewMessage } from '../../lib/notify.ts';
import { disablePush, enablePush, pushState, type PushState } from '../../lib/push.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

/** The order the 9:00 note picks its headline in — same as `morningNote`. */
const MORNING_ORDER = [
  { kind: 'question', label: 'Claude’s answer to a question you asked' },
  { kind: 'tip', label: 'A tip you asked Claude about' },
  { kind: 'dive', label: 'A new deep dive on a stock you follow' },
  { kind: 'pick', label: 'Today’s new pick' },
] as const;

/**
 * Setup → Morning notification: is it on for this device, when it really arrives where you live,
 * what it will say, and — when it's blocked or needs the home screen — exactly how to fix it.
 */
export function NotifyCard() {
  const demo = useDemo();
  const auth = useAuth();
  const signedIn = auth.status === 'signed-in' && !demo;
  const toast = useToast();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const { data } = useResource('today', api.today);
  const { data: tips } = useResource('tips', api.tips);

  const check = useCallback(() => pushState().then(setState).catch(() => setState('unsupported')), []);
  useEffect(() => void check(), [check]);

  const platform = platformOf(navigator.userAgent, navigator.maxTouchPoints, navigator.platform);
  const time = useMemo(() => localNotifyTime(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  const preview = previewMessage(data ?? null, tips ?? []);
  const status = state ? notifyStatus(state, platform, signedIn) : null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try { await work(); } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };
  const turnOn = () => run(async () => {
    const next = await enablePush();
    setState(next);
    toast(next === 'on' ? `You’re set — see you at ${time.time}` : 'Notifications were blocked on this device');
  });
  const turnOff = () => run(async () => { setState(await disablePush()); toast('Turned off for this device'); });
  const test = () => run(async () => { await api.testPush(); toast('Test sent — it should arrive in a few seconds'); });
  const recheck = () => run(async () => {
    const now = await pushState().catch(() => 'unsupported' as const);
    if (now === state) toast('No change yet — try the steps above');
    setState(now);
  });

  return (
    <section id="notify" className="card stack notify" style={{ gap: 14 }} aria-labelledby="notify-title">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="howbuy-icon"><Icon name="bell" size={16} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 id="notify-title" className="title-m">Morning notification</h2>
          <p className="muted notify-when">{time.line}</p>
        </div>
        {status && (
          <span className={`chip notify-status ${status.tone === 'muted' ? '' : status.tone}`}>
            <span className="dot" aria-hidden />{status.label}
          </span>
        )}
      </div>

      <figure className="notify-preview" aria-label="What the notification looks like">
        <img src="/icon-192.png" alt="" width={36} height={36} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="notify-preview-head"><span>100 Baggers Daily</span><span>{time.time}</span></div>
          <div className="notify-preview-title">{preview.title}</div>
          <div className="notify-preview-body">{preview.body}</div>
        </div>
      </figure>
      <div className="stack" style={{ gap: 8 }}>
        <p className="notify-lead">
          One a day, and it leads with what’s yours:
        </p>
        <ol className="notify-order" aria-label="What the notification tells you about, most personal first">
          {MORNING_ORDER.map((o) => (
            <li key={o.kind} aria-current={o.kind === preview.kind ? 'true' : undefined}>
              <span>{o.label}</span>
              {o.kind === preview.kind && <span className="notify-order-now">This morning</span>}
            </li>
          ))}
        </ol>
        <p className="notify-note">
          Anything else that’s ready rides along on one “Also:” line. Tapping opens that answer. No new research for you
          means no notification.
        </p>
      </div>

      {status && (
        <div className="notify-state stack" style={{ gap: 12 }}>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{status.text}</p>
          {status.steps.length > 0 && (
            <ol className="howbuy-steps" aria-label="How to fix it">
              {status.steps.map((s, i) => (
                <li key={s}><span className="howbuy-num" aria-hidden>{i + 1}</span><span style={{ fontSize: 14, lineHeight: 1.45 }}>{s}</span></li>
              ))}
            </ol>
          )}
          {state === 'off' && signedIn && (
            <button className="btn primary" disabled={busy} onClick={turnOn}><Icon name="bell" size={18} />Turn on for this device</button>
          )}
          {state === 'on' && signedIn && (
            <div className="row" style={{ gap: 10 }}>
              <button className="btn" style={{ flex: 1 }} disabled={busy} onClick={test}>Send a test</button>
              <button className="btn ghost" style={{ flex: 1 }} disabled={busy} onClick={turnOff}>Turn off here</button>
            </div>
          )}
          {(state === 'denied' || state === 'needs-install') && (
            <button className="btn" disabled={busy} onClick={recheck}>Check again</button>
          )}
          {signedIn && (state === 'on' || state === 'off') && (
            <p className="notify-note">Each phone or computer is turned on separately.</p>
          )}
          {demo && <p className="notify-note">In demo nothing is sent — leave demo and sign in to turn it on.</p>}
        </div>
      )}
    </section>
  );
}
