import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListenScript } from '../../lib/listen.ts';

export type ListenStatus = 'idle' | 'playing' | 'paused' | 'done' | 'error';

export interface ListenState {
  status: ListenStatus;
  part: number;
  sentence: number;
  rate: number;
}

/** The browser's own voice: on every modern phone and desktop browser, nothing leaves the device. */
export const canListen = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';

/** If the voice hasn't started within this long, say so instead of sitting silent. */
const START_TIMEOUT_MS = 5000;

/**
 * Reads a script aloud one sentence per utterance: long utterances cut out on some phones, and short ones give
 * exact progress and skip. Pause cancels and remembers the sentence (speechSynthesis.pause is unreliable on
 * Android), so resume starts that sentence again. Leaving the screen stops the voice.
 */
export function useListen(script: ListenScript) {
  const [state, setState] = useState<ListenState>({ status: 'idle', part: 0, sentence: 0, rate: 1 });
  const pos = useRef({ part: 0, sentence: 0, rate: 1 });
  const token = useRef(0);
  const watchdog = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scriptRef = useRef(script);
  scriptRef.current = script;

  const silence = useCallback(() => {
    token.current++;
    clearTimeout(watchdog.current);
    if (canListen()) window.speechSynthesis.cancel();
  }, []);

  const speakAt = useCallback((part: number, sentence: number) => {
    silence();
    const parts = scriptRef.current.parts;
    // Past the end of a part → the start of the next one; past the last part → done.
    while (part < parts.length && sentence >= parts[part]!.sentences.length) { part++; sentence = 0; }
    pos.current = { ...pos.current, part, sentence };
    if (part >= parts.length) {
      pos.current = { ...pos.current, part: 0, sentence: 0 };
      setState((s) => ({ ...s, status: 'done', part: parts.length - 1, sentence: parts[parts.length - 1]?.sentences.length ?? 0 }));
      return;
    }
    const t = token.current;
    const u = new SpeechSynthesisUtterance(parts[part]!.sentences[sentence]!);
    u.rate = pos.current.rate;
    u.lang = 'en';
    let started = false;
    u.onstart = () => { started = true; if (t === token.current) clearTimeout(watchdog.current); };
    u.onend = () => { if (t === token.current) speakAt(part, sentence + 1); };
    u.onerror = (e) => {
      if (t !== token.current || e.error === 'interrupted' || e.error === 'canceled') return;
      clearTimeout(watchdog.current);
      setState((s) => ({ ...s, status: 'error' }));
    };
    watchdog.current = setTimeout(() => {
      if (t === token.current && !started) { silence(); setState((s) => ({ ...s, status: 'error' })); }
    }, START_TIMEOUT_MS);
    window.speechSynthesis.speak(u);
    setState((s) => ({ ...s, status: 'playing', part, sentence }));
  }, [silence]);

  const play = useCallback(() => {
    if (!canListen()) return;
    const from = state.status === 'idle' || state.status === 'done' ? { part: 0, sentence: 0 } : pos.current;
    speakAt(from.part, from.sentence);
  }, [speakAt, state.status]);

  const pause = useCallback(() => {
    silence();
    setState((s) => ({ ...s, status: 'paused' }));
  }, [silence]);

  const goTo = useCallback((part: number) => {
    const n = scriptRef.current.parts.length;
    const p = Math.max(0, Math.min(n, part));
    if (state.status === 'playing') speakAt(p, 0);
    else if (p >= n) { silence(); pos.current = { ...pos.current, part: 0, sentence: 0 }; setState((s) => ({ ...s, status: 'done', part: n - 1, sentence: 0 })); }
    else { pos.current = { ...pos.current, part: p, sentence: 0 }; setState((s) => ({ ...s, status: s.status === 'done' || s.status === 'idle' ? 'paused' : s.status, part: p, sentence: 0 })); }
  }, [speakAt, silence, state.status]);

  /** A part you're more than a sentence into restarts; otherwise it goes back one part. */
  const prev = useCallback(() => goTo(state.status === 'done' ? scriptRef.current.parts.length - 1 : pos.current.sentence > 1 ? pos.current.part : pos.current.part - 1), [goTo, state.status]);
  const next = useCallback(() => goTo(pos.current.part + 1), [goTo]);

  const setRate = useCallback((rate: number) => {
    pos.current = { ...pos.current, rate };
    setState((s) => ({ ...s, rate }));
    if (state.status === 'playing') speakAt(pos.current.part, pos.current.sentence);
  }, [speakAt, state.status]);

  const stop = useCallback(() => {
    silence();
    pos.current = { ...pos.current, part: 0, sentence: 0 };
    setState((s) => ({ ...s, status: 'idle', part: 0, sentence: 0 }));
  }, [silence]);

  useEffect(() => () => silence(), [silence]);

  return { state, play, pause, prev, next, setRate, stop };
}
