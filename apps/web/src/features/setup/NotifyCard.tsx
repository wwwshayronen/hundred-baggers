import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MorningChoice } from '@hb/shared';
import { api, invalidate, useDemo, useResource } from '../../api/index.ts';
import { useAuth } from '../../firebase/auth.ts';
import { localNotifyTime, morningChoiceOptions, notifyStatus, notifyWeekday, platformOf, previewMessage, weekFromApp, whenLine } from '../../lib/notify.ts';
import { disablePush, enablePush, pushState, type PushState } from '../../lib/push.ts';
import { Icon } from '../../ui/Icon.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { useToast } from '../../ui/Toast.tsx';
import { useLookBack } from '../lookback/useLookBack.ts';

/** The order the 9:00 note picks its headline in — same as `morningNote`. */
const MORNING_ORDER = [
  { kind: 'question', label: 'Claude’s answer to a question you asked' },
  { kind: 'tip', label: 'A tip you asked Claude about' },
  { kind: 'dive', label: 'A new deep dive on a stock you follow' },
  { kind: 'pick', label: 'Today’s new pick' },
] as const;

/** What the Sunday note sums up, in the same order as `weeklyNote`. */
const WEEK_ORDER = [
  { key: 'answered', label: 'Answers to questions you asked' },
  { key: 'tips', label: 'Tips Claude looked into for you' },
  { key: 'lookBacks', label: 'Calls ready to look back on' },
  { key: 'dives', label: 'New deep dives on stocks you follow' },
  { key: 'picks', label: 'The week’s new picks' },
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
  const canChoose = signedIn || demo;
  const { data: savedChoice } = useResource(canChoose ? 'morning-choice' : 'morning-choice-none',
    canChoose ? api.morningChoice : async (): Promise<MorningChoice> => 'all');
  const [picked, setPicked] = useState<MorningChoice | null>(null);
  const choice = picked ?? savedChoice ?? 'all';
  const options = morningChoiceOptions().concat(
    choice === 'weekly' && !morningChoiceOptions().some((o) => o.id === 'weekly') ? morningChoiceOptions(true).filter((o) => o.id === 'weekly') : [],
  );

  const check = useCallback(() => pushState().then(setState).catch(() => setState('unsupported')), []);
  useEffect(() => void check(), [check]);

  const platform = platformOf(navigator.userAgent, navigator.maxTouchPoints, navigator.platform);
  const time = useMemo(() => localNotifyTime(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  const { data: reports } = useResource('reports', api.reports);
  const look = useLookBack();
  const week = useMemo(() => weekFromApp({ deepDives: data?.deepDives, tips, reports, lookBacks: look?.due.length }),
    [data, tips, reports, look]);
  const weekHas = (k: (typeof WEEK_ORDER)[number]['key']) => (k === 'lookBacks' ? week.lookBacks > 0 : week[k].length > 0);
  const preview = previewMessage(data ?? null, tips ?? [], choice, notifyWeekday(new Date()), week);
  const status = state ? notifyStatus(state, platform, signedIn) : null;
  const weekCount = WEEK_ORDER.filter((o) => weekHas(o.key)).length;
  const nowStep = MORNING_ORDER.find((o) => o.kind === preview.kind);
  const nowLabel = nowStep ? `This morning: ${nowStep.label.charAt(0).toLowerCase()}${nowStep.label.slice(1)}` : 'Nothing new for you this morning';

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
  const choose = async (next: MorningChoice) => {
    if (next === choice) return;
    const before = choice;
    setPicked(next);
    try {
      await api.saveMorningChoice(next);
      invalidate('morning-choice');
      toast(options.find((o) => o.id === next)?.saved ?? 'Saved');
    } catch (e) {
      setPicked(before);
      toast(`Couldn’t save that — ${(e as Error).message}`);
    }
  };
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
          <p className="muted notify-when">{whenLine(time, choice)}</p>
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
      {preview.quiet && (
        <p className="notify-quiet" role="status"><Icon name="info" size={16} /><span>{preview.quiet}</span></p>
      )}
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
      {canChoose && (
        <details className="notify-how notify-choice">
          <summary>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b id="notify-choice-head">What should it tell you about?</b>
              <span className="faint">{options.find((o) => o.id === choice)?.label}</span>
            </span>
            <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
          </summary>
          <div className="stack notify-how-body" style={{ gap: 10 }}>
          <div className="lesson-options notify-options" role="radiogroup" aria-labelledby="notify-choice-head" onKeyDown={onRadioKeys}>
            {options.map((o, i) => (
              <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} tabIndex={tabStop(choice, o.id, i === 0)}
                className={`lesson-option sell-option${choice === o.id ? ' on' : ''}`} onClick={() => void choose(o.id)}>
                <span className="sell-radio" aria-hidden="true" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{o.label}</b>
                  <span className="faint">{o.hint}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="notify-note">For every device you’ve turned it on for. You can change it any time.</p>
          </div>
        </details>
      )}

      <details className="notify-how notify-lead">
        <summary>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{choice === 'weekly' ? 'What Sunday’s note sums up' : 'What it leads with'}</b>
            <span className="faint">{choice === 'weekly' ? (weekCount ? `${weekCount} of 5 this week` : 'Nothing yet this week') : nowLabel}</span>
          </span>
          <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
        </summary>
        <div className="stack notify-how-body" style={{ gap: 8 }}>
        {choice === 'weekly' ? (
          <>
            <ol className="notify-order" aria-label="What the Sunday note sums up, most personal first">
              {WEEK_ORDER.map((o) => (
                <li key={o.key} className={weekHas(o.key) ? 'on' : undefined}>
                  <span>{o.label}</span>
                  {weekHas(o.key) && <span className="notify-order-now">This week</span>}
                </li>
              ))}
            </ol>
            <p className="notify-note">
              The most personal thing leads; the rest fits on one line. Tapping opens it. A week with nothing new means
              no note.
            </p>
          </>
        ) : (
          <>
            <ol className="notify-order" aria-label="What the notification tells you about, most personal first">
              {MORNING_ORDER.map((o) => {
                const alsoOnly = o.kind === 'pick' && choice === 'mine';
                return (
                  <li key={o.kind} aria-current={o.kind === preview.kind ? 'true' : undefined} className={alsoOnly ? 'also-only' : undefined}>
                    <span>{o.label}{alsoOnly && <span className="notify-order-sub"> — only on the “Also:” line</span>}</span>
                    {o.kind === preview.kind && <span className="notify-order-now">This morning</span>}
                  </li>
                );
              })}
            </ol>
            <p className="notify-note">
              Anything else that’s ready rides along on one “Also:” line. Tapping opens that answer. No new research for you
              means no notification.
            </p>
          </>
        )}
        </div>
      </details>

    </section>
  );
}
