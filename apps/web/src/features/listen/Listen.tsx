import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { Report } from '@hb/shared';
import { listenBlurb, listenScript, minutesLeft, nextRate, partLabel, rateLabel } from '../../lib/listen.ts';
import { Icon } from '../../ui/Icon.tsx';
import { canListen, useListen } from './useListen.ts';

/**
 * "Listen to the research": a start button under the one-liner and, once started, a player docked above the tab
 * bar — where you are, the sentence being read, previous/next part, speed and stop. No voice → no button.
 */
export function Listen({ report }: { report: Report }) {
  const script = useMemo(() => listenScript(report), [report]);
  const { state, play, pause, prev, next, setRate, stop } = useListen(script);
  const active = state.status !== 'idle';
  // Room at the bottom of the report so the docked player never covers its end.
  useEffect(() => {
    const screen = document.querySelector('main.screen');
    screen?.classList.toggle('listening', active);
    return () => screen?.classList.remove('listening');
  }, [active]);
  if (!canListen()) return null;

  const playing = state.status === 'playing';
  const part = script.parts[state.part];
  const caption = state.status === 'error'
    ? 'Your phone didn’t start reading. Check the volume and that a text-to-speech voice is on, then try again.'
    : state.status === 'done'
      ? `That’s all of the research on ${report.ticker}.`
      : part?.sentences[state.sentence] ?? '';
  const left = state.status === 'done' || state.status === 'error' ? 0 : minutesLeft(script, state.part, state.sentence, state.rate);
  const where = state.status === 'done' ? 'Finished' : state.status === 'error' ? 'Couldn’t start' : partLabel(script, state.part);
  const mainLabel = playing ? 'Pause' : state.status === 'done' ? 'Play again' : state.status === 'error' ? 'Try again' : 'Resume';

  return (
    <>
      <button
        type="button"
        className={`listen-start${active ? ' on' : ''}`}
        onClick={playing ? pause : play}
        aria-label={!active ? undefined : playing ? 'Pause listening' : state.status === 'error' ? 'Try listening again' : state.status === 'done' ? 'Listen again' : 'Resume listening'}
      >
        <span className="listen-start-icon" aria-hidden="true">
          {playing ? <span className="listen-eq"><i /><i /><i /></span> : <Icon name="headphones" size={18} />}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{!active ? 'Listen to the research' : playing ? 'Listening now' : state.status === 'error' ? 'Couldn’t start reading' : state.status === 'done' ? 'Listened to the end' : 'Paused'}</b>
          <span className="muted">{!active ? listenBlurb(script) : state.status === 'error' ? 'Tap to try again' : state.status === 'done' ? 'Tap to play it again' : where}</span>
        </span>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>

      {active && createPortal(
        <section className="listen-player" aria-label={`Listening to ${report.ticker}`}>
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
    </>
  );
}
