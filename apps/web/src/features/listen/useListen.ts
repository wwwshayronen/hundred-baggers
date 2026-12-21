import { useCallback, useEffect, useRef, useState } from 'react';
import { parseSpots, resumeAt, withSpot, type ListenScript, type ListenSpot } from '../../lib/listen.ts';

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

/* Where you stopped, per script, on this device only (nothing synced: it's a convenience, not a record). */
const SPOTS_KEY = 'hb.listen.spots';
function readSpots() {
  try { return parseSpots(localStorage.getItem(SPOTS_KEY)); } catch { return {}; }
}
function saveSpot(key: string, spot: ListenSpot | null) {
  try { localStorage.setItem(SPOTS_KEY, JSON.stringify(withSpot(readSpots(), key, spot))); } catch { /* private mode: just don't remember */ }
}

/* One voice at a time: the phone has one, so starting a second player quietly stops the first (its place is kept). */
let owner: { id: object; halt: () => void } | null = null;
/* How many players are open on the page — the screen keeps room at the bottom while any is. */
let openPlayers = 0;

/** Keeps room under the screen's content while a player is docked over it. */
export function usePlayerRoom(open: boolean) {
  useEffect(() => {
    if (!open) return;
    openPlayers++;
    document.querySelector('main.screen')?.classList.add('listening');
    return () => {
      openPlayers--;
      if (!openPlayers) document.querySelector('main.screen')?.classList.remove('listening');
    };
  }, [open]);
}

/**
 * Reads a script aloud one sentence per utterance: long utterances cut out on some phones, and short ones give
 * exact progress and skip. Pause cancels and remembers the sentence (speechSynthesis.pause is unreliable on
 * Android), so resume starts that sentence again. Leaving the screen stops the voice. With a `spotKey`, the
 * sentence being read is remembered on this device, so the next start can carry on from there.
 */
export function useListen(script: ListenScript, spotKey?: string) {
  const [state, setState] = useState<ListenState>({ status: 'idle', part: 0, sentence: 0, rate: 1 });
  const [resume, setResume] = useState(() => (spotKey ? resumeAt(script, readSpots()[spotKey]) : null));
  const pos = useRef({ part: 0, sentence: 0, rate: 1 });
  const token = useRef(0);
  const watchdog = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scriptRef = useRef(script);
  scriptRef.current = script;
  const me = useRef({});

  const silence = useCallback(() => {
    token.current++;
    clearTimeout(watchdog.current);
    if (canListen()) window.speechSynthesis.cancel();
  }, []);

  /** Forget the place (finished) or note it (stopped part-way) — and refresh what the start button offers. */
  const remember = useCallback((at: { part: number; sentence: number } | null) => {
    if (!spotKey) return;
    const part = at ? scriptRef.current.parts[at.part] : undefined;
    const spot = part ? { part: part.id, sentence: at!.sentence, at: Date.now() } : null;
    saveSpot(spotKey, spot);
    setResume(resumeAt(scriptRef.current, spot ?? undefined));
  }, [spotKey]);

  const speakAt = useCallback((part: number, sentence: number) => {
    silence();
    if (owner && owner.id !== me.current) owner.halt();
    const parts = scriptRef.current.parts;
    // Past the end of a part → the start of the next one; past the last part → done.
    while (part < parts.length && sentence >= parts[part]!.sentences.length) { part++; sentence = 0; }
    pos.current = { ...pos.current, part, sentence };
    if (part >= parts.length) {
      pos.current = { ...pos.current, part: 0, sentence: 0 };
      remember(null);
      setState((s) => ({ ...s, status: 'done', part: parts.length - 1, sentence: parts[parts.length - 1]?.sentences.length ?? 0 }));
      return;
    }
    owner = { id: me.current, halt: () => { silence(); setState((s) => ({ ...s, status: 'idle' })); } };
    if (spotKey) saveSpot(spotKey, { part: parts[part]!.id, sentence, at: Date.now() });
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
  }, [silence, remember, spotKey]);

  /** From the top, or (from idle) where you stopped last time. */
  const play = useCallback(() => {
    if (!canListen()) return;
    const from = state.status === 'done' ? { part: 0, sentence: 0 }
      : state.status === 'idle' ? (resume ?? { part: 0, sentence: 0 })
        : pos.current;
    speakAt(from.part, from.sentence);
  }, [speakAt, state.status, resume]);

  const startOver = useCallback(() => { if (canListen()) speakAt(0, 0); }, [speakAt]);

  const pause = useCallback(() => {
    silence();
    setState((s) => ({ ...s, status: 'paused' }));
  }, [silence]);

  const goTo = useCallback((part: number) => {
    const n = scriptRef.current.parts.length;
    const p = Math.max(0, Math.min(n, part));
    if (state.status === 'playing') speakAt(p, 0);
    else if (p >= n) { silence(); remember(null); pos.current = { ...pos.current, part: 0, sentence: 0 }; setState((s) => ({ ...s, status: 'done', part: n - 1, sentence: 0 })); }
    else { pos.current = { ...pos.current, part: p, sentence: 0 }; remember({ part: p, sentence: 0 }); setState((s) => ({ ...s, status: s.status === 'done' || s.status === 'idle' ? 'paused' : s.status, part: p, sentence: 0 })); }
  }, [speakAt, silence, remember, state.status]);

  /** A part you're more than a sentence into restarts; otherwise it goes back one part. */
  const prev = useCallback(() => goTo(state.status === 'done' ? scriptRef.current.parts.length - 1 : pos.current.sentence > 1 ? pos.current.part : pos.current.part - 1), [goTo, state.status]);
  const next = useCallback(() => goTo(pos.current.part + 1), [goTo]);

  const setRate = useCallback((rate: number) => {
    pos.current = { ...pos.current, rate };
    setState((s) => ({ ...s, rate }));
    if (state.status === 'playing') speakAt(pos.current.part, pos.current.sentence);
  }, [speakAt, state.status]);

  /** Closes the player; the place is kept, so the start button offers "Carry on listening". */
  const stop = useCallback(() => {
    silence();
    if (state.status === 'playing' || state.status === 'paused') remember({ ...pos.current });
    pos.current = { ...pos.current, part: 0, sentence: 0 };
    setState((s) => ({ ...s, status: 'idle', part: 0, sentence: 0 }));
  }, [silence, remember, state.status]);

  // Another player took the voice: refresh what our start button offers from the place we saved.
  useEffect(() => {
    if (state.status === 'idle' && spotKey) setResume(resumeAt(scriptRef.current, readSpots()[spotKey]));
  }, [state.status, spotKey]);

  useEffect(() => () => {
    if (owner?.id === me.current) { silence(); owner = null; }
  }, [silence]);

  return { state, resume, play, startOver, pause, prev, next, setRate, stop };
}
