import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Chapter, Report } from '@hb/shared';
import { captionWords, diveBlurb, diveScript, wordAt, listenBlurb, listenScript, minutesLeft, nextRate, partLabel, placeAt, rateLabel, resumeLine, type ListenPlace, type ListenScript } from '../../lib/listen.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { canListen, chooseVoice, useListen, usePlayerRoom, useVoices } from './useListen.ts';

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
  /** Half a row, next to the sources on the report: short words, same button. */
  half?: boolean;
  /** On the report: "Show me" points out the line being read (switching tab), while the voice carries on. */
  onShow?: (place: ListenPlace) => void;
}

/** Choose a voice: the English voices this phone has. Picking one while reading restarts the sentence in it. */
function VoiceSheet({ open, onClose, playing }: { open: boolean; onClose: () => void; playing: boolean }) {
  const { voices, chosen } = useVoices();
  const options = [{ uri: '', name: 'Your phone’s usual voice', accent: 'The one your phone uses for reading aloud' }, ...voices];
  const current = chosen ?? '';
  return (
    <Sheet open={open} onClose={onClose} title="Choose a voice">
      <p className="muted" style={{ fontSize: 14, marginTop: -4 }}>
        {playing ? 'Tap one to hear it — the sentence starts again in that voice.' : 'Tap one, then press play to hear it.'}
      </p>
      <div className="lesson-options voice-options" role="radiogroup" aria-label="Voices" onKeyDown={onRadioKeys}>
        {options.map((v, i) => (
          <button key={v.uri || 'default'} type="button" role="radio" aria-checked={current === v.uri} tabIndex={tabStop(current || 'default', v.uri || 'default', i === 0)}
            className={`lesson-option sell-option${current === v.uri ? ' on' : ''}`} onClick={() => chooseVoice(v.uri || null)}>
            <span className="sell-radio" aria-hidden="true" />
            <span style={{ flex: 1, minWidth: 0 }}><b>{v.name}</b><span className="faint">{v.accent}</span></span>
          </button>
        ))}
      </div>
      <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>Voices come with your phone, so the list differs between devices. Nothing you listen to leaves this phone.</p>
      <button type="button" className="btn block" style={{ marginTop: 12 }} onClick={onClose}>Done</button>
    </Sheet>
  );
}

/**
 * The sentence being read, as a read-along: words already said in full white, the one being said in green, the rest
 * dimmer. Two to three lines tall; a longer sentence scrolls so the voice's line stays in view.
 */
function Caption({ text, char, follow, error }: { text: string; char: number; follow: boolean; error: boolean }) {
  const words = useMemo(() => captionWords(text), [text]);
  const now = follow ? wordAt(words, char) : -1;
  const box = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const word = el.querySelector<HTMLElement>('.now');
    const line = parseFloat(getComputedStyle(el).lineHeight) || 20;
    // Keep the line before the voice's line in view, for context.
    el.scrollTop = word ? Math.max(0, Math.min(el.scrollHeight - el.clientHeight, word.offsetTop - line)) : 0;
  }, [now, text]);
  if (!follow) return <p ref={box} className={`listen-caption${error ? ' error' : ''}`}>{text}</p>;
  return (
    <p ref={box} className="listen-caption follow">
      {words.map((w, i) => <span key={i} className={i < now ? 'said' : i === now ? 'now' : undefined}>{w.text}</span>)}
    </p>
  );
}

/** Tells the page how tall the docked player is, so the screen keeps exactly that much room under its content. */
function usePlayerHeight(el: RefObject<HTMLElement | null>, open: boolean) {
  useLayoutEffect(() => {
    const node = el.current;
    if (!open || !node) return;
    const root = document.documentElement.style;
    const set = () => root.setProperty('--listen-h', `${Math.ceil(node.getBoundingClientRect().height)}px`);
    set();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null;
    ro?.observe(node);
    return () => { ro?.disconnect(); root.removeProperty('--listen-h'); };
  }, [el, open]);
}

/**
 * A start button and, once started, a player docked above the tab bar — where you are, the sentence being read,
 * previous/next part, speed and stop. From idle with a saved place it offers "Carry on listening" (and "Start
 * over"). No voice in the browser → nothing at all.
 */
function ListenPlayer({ script, spotKey, title, blurb, what, doneLine, compact, half, onShow }: PlayerProps) {
  const { state, char, resume, play, startOver, pause, prev, next, setRate, stop } = useListen(script, spotKey, { title: what });
  const startBtn = useRef<HTMLButtonElement>(null);
  const playerEl = useRef<HTMLElement>(null);
  const { voices } = useVoices();
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [shown, setShown] = useState('');
  const active = state.status !== 'idle';
  usePlayerRoom(active);
  usePlayerHeight(playerEl, active);
  if (!canListen()) return null;
  /** ✕ closes the player; keyboard and screen-reader users land back on the button that started it. */
  const close = () => { stop(); startBtn.current?.focus(); };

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
  const place = onShow && (playing || state.status === 'paused') ? placeAt(script, state.part, state.sentence) : null;
  const show = () => { if (!place || !onShow) return; onShow(place); setShown(`Showing ${part?.title ?? 'it'} in the report.`); };
  const halfTitle = carryOn ? 'Carry on' : !active ? 'Listen' : state.status === 'error' ? 'Try again' : state.status === 'done' ? 'Play again' : playing ? 'Listening' : 'Paused';
  const halfSub = carryOn ? `${minutesLeft(script, resume!.part, resume!.sentence, 1)} min left` : !active ? `About ${script.minutes} min`
    : left > 0 ? `${left} min left` : where;
  const startSub = carryOn ? resumeLine(script, resume!) : !active ? blurb
    : state.status === 'error' ? 'Tap to try again' : state.status === 'done' ? 'Tap to play it again' : where;

  return (
    <div className={`listen-entry${compact ? ' compact' : ''}${half ? ' half' : ''}`}>
      <button
        ref={startBtn}
        type="button"
        className={`listen-start${active ? ' on' : ''}`}
        onClick={playing ? pause : play}
        aria-label={carryOn ? `Carry on listening ${resumeLine(script, resume!).replace(/^From/, 'from')}`
          : !active ? (half ? `${title}. ${blurb}` : undefined) : playing ? 'Pause listening' : state.status === 'error' ? 'Try listening again' : state.status === 'done' ? 'Listen again' : 'Resume listening'}
      >
        <span className="listen-start-icon" aria-hidden="true">
          {playing ? <span className="listen-eq"><i /><i /><i /></span> : <Icon name="headphones" size={compact ? 16 : 18} />}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{half ? halfTitle : startTitle}</b>
          <span className="muted">{half ? halfSub : startSub}</span>
        </span>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>
      {carryOn && <button type="button" className="listen-over" onClick={startOver}><Icon name="prev" size={14} /> Start over</button>}

      {active && createPortal(
        <section ref={playerEl} className="listen-player" aria-label={`Listening to ${what}`}>
          <div className="listen-top">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className={`listen-where${state.status === 'error' ? ' error' : ''}`}>{where}</div>
              {left > 0 && <div className="faint listen-left">About {left} min left</div>}
            </div>
            {place && (
              <button type="button" className="listen-show" onClick={show} aria-label={`Show me: point out ${part?.title ?? 'this'} in the report`}>
                <Icon name="locate" size={15} /> <span className="listen-show-text">Show me</span>
              </button>
            )}
            <button type="button" className="icon-btn bare listen-close" onClick={close} aria-label="Stop listening"><Icon name="close" size={18} /></button>
          </div>
          <div className="listen-bar" aria-hidden="true">
            {script.parts.map((p, i) => {
              const fill = state.status === 'done' || i < state.part ? 100 : i > state.part ? 0 : (state.sentence / p.sentences.length) * 100;
              return <span key={p.id}><span style={{ width: `${fill}%` }} /></span>;
            })}
          </div>
          <Caption text={caption} char={char} follow={playing || state.status === 'paused'} error={state.status === 'error'} />
          <span className="sr-only" aria-live="polite">{state.status === 'error' ? caption : state.status === 'done' ? 'Finished.' : part ? `Now: ${part.title}` : ''}</span>
          <span className="sr-only" aria-live="polite">{shown}</span>
          <div className="listen-controls">
            <button type="button" className="listen-rate" onClick={() => setRate(nextRate(state.rate))} aria-label={`Speed ${rateLabel(state.rate)}. Change speed`}>
              {rateLabel(state.rate)}
            </button>
            <button type="button" className="icon-btn listen-prev" onClick={prev} aria-label="Previous part" disabled={state.status !== 'done' && state.part === 0 && state.sentence <= 1}><Icon name="prev" size={18} /></button>
            <button type="button" className="listen-main" onClick={playing ? pause : play} aria-label={mainLabel}>
              <Icon name={playing ? 'pause' : 'play'} size={22} strokeWidth={2.2} />
            </button>
            <button type="button" className="icon-btn listen-next" onClick={next} aria-label="Next part" disabled={state.status === 'done'}><Icon name="next" size={18} /></button>
            {voices.length > 1
              ? <button type="button" className="listen-rate listen-voice" onClick={() => setVoiceOpen(true)} aria-haspopup="dialog" aria-label="Choose a voice">Voice</button>
              : <span className="listen-rate-twin" aria-hidden="true" />}
          </div>
        </section>,
        document.body,
      )}
      {active && <VoiceSheet open={voiceOpen} onClose={() => setVoiceOpen(false)} playing={playing} />}
    </div>
  );
}

/** "Listen to the research": the whole report — on the report and on Today's pick (one shared place). */
export function Listen({ report, onShow, half }: { report: Report; onShow?: (place: ListenPlace) => void; half?: boolean }) {
  const script = useMemo(() => listenScript(report), [report]);
  return (
    <ListenPlayer
      script={script}
      spotKey={report.id}
      title="Listen to the research"
      blurb={listenBlurb(script)}
      what={report.ticker}
      doneLine={`That’s all of the research on ${report.ticker}.`}
      onShow={onShow}
      half={half}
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
