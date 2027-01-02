import { useEffect, useRef, useState } from 'react';
import { cleanTalk, TALK_LEANS, TALK_WHO, TALK_WHO_MAX, TALK_WORDS_MAX, type Talk, type TalkLean } from '../../lib/talks.ts';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { removeTalk, saveTalk } from './useTalks.ts';

type Stock = { id: string; ticker: string };

/** Note what the other person said: who, how they felt (the only must), and their words. Also edits one. */
export function TalkNoteForm({ stock, talk, onDone }: { stock: Stock; talk?: Talk; onDone: () => void }) {
  const toast = useToast();
  const [who, setWho] = useState(talk?.who ?? '');
  const [lean, setLean] = useState<TalkLean | null>(talk?.lean ?? null);
  const [words, setWords] = useState(talk?.words ?? '');
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const firstRef = useRef<HTMLParagraphElement>(null);
  const leanRef = useRef<HTMLDivElement>(null);
  // This can replace the "Talk it over" sheet's content: start reading here, not at the button that went.
  useEffect(() => firstRef.current?.focus({ preventScroll: true }), []);

  const run = async (job: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await job();
      toast(done);
      onDone();
    } catch (e) {
      toast((e as Error).message || 'Couldn’t save — try again');
      setBusy(false);
    }
  };
  const save = () => {
    const t = cleanTalk({ id: talk?.id ?? `t${Date.now().toString(36)}`, at: talk?.at ?? new Date().toISOString(), who, lean, words });
    if (!t) {
      setMissing(true);
      leanRef.current?.querySelector('button')?.focus();
      return;
    }
    void run(() => saveTalk(stock, t), 'Saved — you’ll see it when you decide');
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <p ref={firstRef} tabIndex={-1} className="muted" style={{ margin: 0, outline: 'none' }}>
        You’ll see this again when you make your call on {stock.ticker}. Only you can see it.
      </p>

      <div className="field">
        <label htmlFor="talk-who">Who did you ask? <span className="faint">(optional)</span></label>
        <input id="talk-who" className="input" value={who} maxLength={TALK_WHO_MAX} autoComplete="off" onChange={(e) => setWho(e.target.value)} placeholder="A name, or pick one below" />
        <div className="talk-questions" role="group" aria-label="Quick picks">
          {TALK_WHO.map((w) => (
            <button key={w} type="button" className="chip select" aria-pressed={who === w} onClick={() => setWho(who === w ? '' : w)}>{w}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="label" id="talk-lean">How did they feel about it?</span>
        <div ref={leanRef} className="talk-leans" role="radiogroup" aria-labelledby="talk-lean" aria-describedby={missing && !lean ? 'talk-lean-need' : undefined} onKeyDown={onRadioKeys}>
          {TALK_LEANS.map((l, i) => (
            <button key={l.id} type="button" role="radio" aria-checked={lean === l.id} tabIndex={tabStop(lean, l.id, i === 0)} className={`talk-lean ${l.tone}`} onClick={() => setLean(l.id)}>
              <span className="dot" aria-hidden="true" />{l.label}
            </button>
          ))}
        </div>
        {missing && !lean && <span id="talk-lean-need" role="alert" className="bad" style={{ fontSize: 13 }}>Pick the closest one to save.</span>}
      </div>

      <div className="field">
        <label htmlFor="talk-words">What did they say? <span className="faint">(optional)</span></label>
        <textarea id="talk-words" className="input" rows={3} maxLength={TALK_WORDS_MAX} value={words} onChange={(e) => setWords(e.target.value)}
          placeholder="e.g. Three customers is not many. What if one leaves?" />
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <button className="btn primary block" onClick={save} disabled={busy}>Save what they said</button>
        {talk && <button className="btn ghost block" disabled={busy} onClick={() => run(() => removeTalk(stock, talk.id), 'Deleted')}>Delete this note</button>}
      </div>
    </div>
  );
}

export function TalkNoteSheet({ stock, talk, onClose }: { stock: Stock; talk?: Talk; onClose: () => void }) {
  return <Sheet open onClose={onClose} title={`What they said about ${stock.ticker}`}><TalkNoteForm stock={stock} talk={talk} onDone={onClose} /></Sheet>;
}
