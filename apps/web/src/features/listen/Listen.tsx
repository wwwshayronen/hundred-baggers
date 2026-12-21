import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { Chapter, Report } from '@hb/shared';
import { diveBlurb, diveScript, listenBlurb, listenScript, minutesLeft, nextRate, partLabel, rateLabel, resumeLine, type ListenScript } from '../../lib/listen.ts';
import { Icon } from '../../ui/Icon.tsx';
import { canListen, useListen, usePlayerRoom } from './useListen.ts';

interface PlayerProps {
  script: ListenScript;
  /** Where you stopped is remembered under this key (this device). The report and Today's pick share one. */
  spotKey: string;
  /** "Listen to the research" / "Listen to this dive". */
  title: string;
  blurb: string;
  /** Names the player region: "Listening to TIDE" / "Listening to TIDE’s deep dive". */
  what: string;
  doneLine: string;
  compact?: boolean;
}

/**
 * A start button and, once started, a player docked above the tab bar — where you are, the sentence being read,
 * previous/next part, speed and stop. From idle with a saved place it offers "Carry on listening" (and "Start
 * over"). No voice in the browser → nothing at all.
 */
function ListenPlayer({ script, spotKey, title, blurb, what, doneLine, compact }: PlayerProps) {
  const { state, resume, play, startOver, pause, prev, next, setRate, stop } = useListen(script, spotKey);
  const active = state.status !== 'idle';
  usePlayerRoom(active);
  if (!canListen()) return null;

  const playing = state.status === 'playing';
  const carryOn = !active && !!resume;
  const part = script.parts[state.part];
  const caption = state.status === 'error'
    ? 'Your phone didn’t start reading. Check the volume and that a text-to-speech voice is on, then try again.'
    : state.status === 'done' ? doneLine : part?.sentences[state.sentence] ?? '';
  const left = state.status === 'done' || state.status === 'error' ? 0 : minutesLeft(script, state.part, state.sentence, state.rate);
  const where = state.status === 'done' ? 'Finished' : state.status === 'error' ? 'Couldn’t start' : partLabel(script, state.part);
  const mainLabel = playing ? 'Pause' : state.status === 'done' ? 'Play again' : state.status === 'error' ? 'Try again' : 'Resume';
  const startTitle = carryOn ? 'Carry on listening' : !active ? title
    : playing ? 'Listening now' : state.status === 'error' ? 'Couldn’t start reading' : state.status === 'done' ? 'Listened to the end' : 'Paused';
  const startSub = carryOn ? resumeLine(script, resume!) : !active ? blurb
    : state.status === 'error' ? 'Tap to try again' : state.status === 'done' ? 'Tap to play it again' : where;

  return (
    <div className={`listen-entry${compact ? ' compact' : ''}`}>
      <button
        type="button"
        className={`listen-start${active ? ' on' : ''}`}
        onClick={playing ? pause : play}
        aria-label={carryOn ? `Carry on listening ${resumeLine(script, resume!).replace(/^From/, 'from')}`
          : !active ? undefined : playing ? 'Pause listening' : state.status === 'error' ? 'Try listening again' : state.status === 'done' ? 'Listen again' : 'Resume listening'}
      >
        <span className="listen-start-icon" aria-hidden="true">
          {playing ? <span className="listen-eq"><i /><i /><i /></span> : <Icon name="headphones" size={compact ? 16 : 18} />}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{startTitle}</b>
          <span className="muted">{startSub}</span>
        </span>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>
      {carryOn && <button type="button" className="listen-over" onClick={startOver}><Icon name="prev" size={14} /> Start over</button>}

      {active && createPortal(
        <section className="listen-player" aria-label={`Listening to ${what}`}>
          <div className="listen-top">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className={`listen-where${state.status === 'error' ? ' error' : ''}`}>{where}</div>
              {left > 0 && <div className="faint listen-left">About {left} min left</div>}
            </div>
            <button type="button" className="icon-btn bare listen-close" onClick={stop} aria-label="Stop listening"><Icon name="close" size={18} /></button>
          </div>
          <div className="listen-bar" aria-hidden="true">
            {script.parts.map((p, i) => {
              const fill = state.status === 'done' || i < state.part ? 100 : i > state.part ? 0 : (state.sentence / p.sentences.length) * 100;
              return <span key={p.id}><span style={{ width: `${fill}%` }} /></span>;
            })}
          </div>
          <p className={`listen-caption${state.status === 'error' ? ' error' : ''}`}>{caption}</p>
          <span className="sr-only" aria-live="polite">{state.status === 'error' ? caption : state.status === 'done' ? 'Finished.' : part ? `Now: ${part.title}` : ''}</span>
          <div className="listen-controls">
            <button type="button" className="listen-rate" onClick={() => setRate(nextRate(state.rate))} aria-label={`Speed ${rateLabel(state.rate)}. Change speed`}>
              {rateLabel(state.rate)}
            </button>
            <button type="button" className="icon-btn" onClick={prev} aria-label="Previous part" disabled={state.status !== 'done' && state.part === 0 && state.sentence <= 1}><Icon name="prev" size={18} /></button>
            <button type="button" className="listen-main" onClick={playing ? pause : play} aria-label={mainLabel}>
              <Icon name={playing ? 'pause' : 'play'} size={22} strokeWidth={2.2} />
            </button>
            <button type="button" className="icon-btn" onClick={next} aria-label="Next part" disabled={state.status === 'done'}><Icon name="next" size={18} /></button>
            <span className="listen-rate-twin" aria-hidden="true" />
          </div>
        </section>,
        document.body,
      )}
    </div>
  );
}

/** "Listen to the research": the whole report — on the report and on Today's pick (one shared place). */
export function Listen({ report }: { report: Report }) {
  const script = useMemo(() => listenScript(report), [report]);
  return (
    <ListenPlayer
      script={script}
      spotKey={report.id}
      title="Listen to the research"
      blurb={listenBlurb(script)}
      what={report.ticker}
      doneLine={`That’s all of the research on ${report.ticker}.`}
    />
  );
}

/** "Listen to this dive": one deep dive on its own — on the Deep dives tab and Today's deep-dive cards. */
export function ListenDive({ report, dive }: { report: Report; dive: Chapter }) {
  const script = useMemo(() => diveScript(report, dive), [report, dive]);
  return (
    <ListenPlayer
      compact
      script={script}
      spotKey={`${report.id}:day-${dive.day}`}
      title="Listen to this dive"
      blurb={diveBlurb(script, dive)}
      what={`${report.ticker}’s deep dive, day ${dive.day}`}
      doneLine={`That’s the deep dive on ${report.ticker}.`}
    />
  );
}
