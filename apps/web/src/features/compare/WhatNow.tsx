import { useEffect, useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import type { Side } from '../../lib/compare.ts';
import { whatNext, type NextStep } from '../../lib/compareNext.ts';
import type { SoftCall } from '../../lib/decisionNote.ts';
import { callEffect, callToast } from '../../lib/digPause.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { CallSheet } from '../decide/CallSheet.tsx';
import { DecideSheet } from '../decide/DecideSheet.tsx';
import { useOtherDigs } from '../decide/useOtherDigs.ts';

const ICON: Record<NextStep['kind'], IconName> = { add: 'plus', watch: 'bell', pass: 'x', story: 'calendar', sell: 'exit' };
const iconOf = (s: NextStep): IconName => (s.kind === 'add' && s.out ? 'swap' : ICON[s.kind]);

/** "What now?": the comparison ends on the step that fits where both stand with you, done right here. */
export function WhatNow({ A, B }: { A: Report; B: Report }) {
  const { data: held, error, reload } = useResource('portfolio', api.portfolio);
  const [doing, setDoing] = useState<NextStep | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const reports: Record<Side, Report> = { a: A, b: B };
  // After a call, the button you tapped may be gone: land on what the card says instead (once the sheet has let go).
  const landed = useRef(false);
  useEffect(() => {
    if (doing || !landed.current) return;
    landed.current = false;
    headRef.current?.focus({ preventScroll: true });
  }, [doing]);

  if (!held) {
    return error
      ? <LoadError what="your 10" error={error} onRetry={reload} safe="Without it we can’t say which of these you own" />
      : <div className="skeleton" style={{ height: 220 }} />;
  }
  const next = whatNext(A, B, held);
  const settled = () => { landed.current = true; setDoing(null); };
  const target = doing && reports[doing.side];

  return (
    <section className="card stack cmp-next" aria-labelledby="cmp-next">
      <div className="stack" style={{ gap: 4 }}>
        <div className="eyebrow">What now?</div>
        <h2 id="cmp-next" ref={headRef} tabIndex={-1} className="title-m">{next.title}</h2>
        <p className="body">{next.why}</p>
      </div>
      {next.notes.map((n) => <blockquote key={n.side} className="decided-note"><span className="faint">{n.label}</span>{n.text}</blockquote>)}
      {next.lead && (
        <button className="btn primary block" onClick={() => setDoing(next.lead)}><Icon name={iconOf(next.lead)} size={18} /> {next.lead.label}</button>
      )}
      {next.more.length > 0 && (
        <div className="hold-acts">
          {next.more.map((s) => <Row key={`${s.kind}-${s.side}`} step={s} onDo={() => setDoing(s)} />)}
        </div>
      )}

      {target && doing.kind === 'add' && (
        <DecideSheet key={`${target.id}:${doing.out ?? ''}`} report={target} replacing={doing.out} open onClose={() => setDoing(null)} onAdded={settled} />
      )}
      {target && (doing.kind === 'watch' || doing.kind === 'pass') && (
        <Call report={target} call={doing.kind === 'pass' ? 'pass' : 'watchlist'} onClose={() => setDoing(null)} onDone={settled} />
      )}
    </section>
  );
}

function Row({ step: s, onDo }: { step: NextStep; onDo: () => void }) {
  const body = (
    <>
      <span className="tip-entry-icon" aria-hidden="true"><Icon name={iconOf(s)} size={18} /></span>
      <span style={{ flex: 1, minWidth: 0 }}><b>{s.label}</b><span className="faint">{s.hint}</span></span>
      <Icon name="chevron" size={16} />
    </>
  );
  if (s.kind === 'story') return <a className="sell-link" href={href({ name: 'portfolio', slot: s.slot, check: true })}>{body}</a>;
  if (s.kind === 'sell') return <a className="sell-link" href={href({ name: 'sell', slot: s.slot })}>{body}</a>;
  return <button type="button" className="sell-link" onClick={onDo}>{body}</button>;
}

function Call({ report, call, onClose, onDone }: { report: Report; call: SoftCall; onClose: () => void; onDone: () => void }) {
  const others = useOtherDigs(report.id);
  const toast = useToast();
  // Only a stock Claude is digging into holds up new picks; for the rest there's nothing to say about them.
  const digging = report.status === 'researching';
  const confirm = async (c: SoftCall, note: string) => {
    try {
      await api.decide(report.id, { action: c, note: note || undefined });
    } catch (e) {
      toast((e as Error).message); // the sheet stays open with what you wrote
      return;
    }
    invalidate('today', 'reports', `report:${report.id}`);
    toast(callToast(c, digging ? others : undefined));
    onDone();
  };
  return <CallSheet report={report} call={call} effect={callEffect(call, digging ? others : undefined)} onClose={onClose} onConfirm={confirm} />;
}
