import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { href } from '../app/router.ts';
import { findWords, markWords, plainWord, type Segment } from '../lib/plainWords.ts';
import { closeWordsHint, knowWord, knownIds, lookUpWord, useWords } from '../lib/wordsLog.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';

/**
 * "Money words, in plain words": wherever Claude's research is read (a report, a deep dive on Today, an answer to
 * your tip), finance words get a quiet dotted underline; a tap opens what the word means, the sentence it came from,
 * and where to read more. Outside a <PlainWordsProvider> text renders exactly as before.
 */
interface Open { word: string; context?: string }
interface Ctx { open: (o: Open) => void; skip: string[]; descId: string }
const WordsContext = createContext<Ctx | null>(null);

export interface WordsSource {
  /** The research the words sit in: "See its number" needs it, and Learn links back to it. */
  reportId?: string;
  ticker?: string;
  /** Where the sentence comes from, for "In …" in the sheet (default "NWND’s research"). */
  where?: string;
}

/** "NWND’s research", or the source's own name ("Claude’s answer on Zephyr Hydrogen"). */
export function sourceName({ ticker, where }: WordsSource): string {
  return where ?? (ticker ? `${ticker}’s research` : 'the research');
}

export function PlainWordsProvider({ reportId, ticker, where, children }: WordsSource & { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const words = useWords();
  // One short description every word button points to: the word itself stays the button's name, so a screen
  // reader reading the sentence hears "backlog, button" in place — then, if it pauses there, what the tap does.
  const descId = useId();
  // Words you said you know stop being underlined (the key keeps the list stable between renders).
  const skipKey = knownIds(words).join(',');
  const value = useMemo<Ctx>(() => ({
    open: (o) => { lookUpWord({ id: o.word, ticker, reportId, context: o.context }); setOpen(o); },
    skip: skipKey ? skipKey.split(',') : [],
    descId,
  }), [skipKey, ticker, reportId, descId]);
  const close = useCallback(() => setOpen(null), []);
  return (
    <WordsContext.Provider value={value}>
      <span id={descId} className="sr-only" hidden>Money word. Opens what it means here.</span>
      {children}
      {open && <WordSheet {...open} reportId={reportId} ticker={ticker} where={sourceName({ ticker, where })} onClose={close} />}
    </WordsContext.Provider>
  );
}

/** Mark a group of texts once (first time each word appears); plain segments when there's no provider. */
export function useMarked(texts: string[]): Segment[][] | null {
  const ctx = useContext(WordsContext);
  const key = texts.join('\u0000');
  const skip = ctx?.skip.join(',') ?? '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (ctx ? markWords(texts, { skip: ctx.skip }) : null), [!!ctx, key, skip]);
}

/**
 * A one-time hint in the first report you read: underlined words can be tapped. Retired for good once you open a
 * word (anywhere) or close it. Only shown when these texts really have a word to tap.
 */
export function WordsHint({ texts }: { texts: string[] }) {
  const ctx = useContext(WordsContext);
  const words = useWords();
  const has = useMemo(() => {
    if (!ctx) return false;
    const skip = new Set(ctx.skip);
    return texts.some((t) => findWords(t).some((h) => !skip.has(h.id)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!ctx, texts.join('\u0000'), ctx?.skip.join(',')]);
  if (!ctx || words.hintDone || !has) return null;
  return (
    <div className="words-hint" role="note">
      <p><span className="words-hint-sample" aria-hidden="true">Dotted</span> words are money words. Tap one to see what it means here.</p>
      <button type="button" className="icon-btn words-hint-close" aria-label="Close the tip about underlined words" onClick={closeWordsHint}>
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}

/** Renders one marked text (or the plain text when nothing is marked). */
export function Worded({ text, segs }: { text: string; segs?: Segment[] | null }) {
  const ctx = useContext(WordsContext);
  if (!ctx || !segs) return <>{text}</>;
  return (
    <>
      {segs.map((s, i) => {
        if (!s.word) return <span key={i}>{s.text}</span>;
        const w = plainWord(s.word);
        return (
          <button key={i} type="button" className="word" aria-haspopup="dialog" aria-describedby={ctx.descId}
            title={w ? `${w.label}: what it means` : undefined}
            onClick={() => ctx.open({ word: s.word!, context: s.context })}>{s.text}</button>
        );
      })}
    </>
  );
}

/** Paragraphs of research (separated by blank lines), with money words explained. */
export function WordedParagraphs({ text }: { text: string }) {
  const paras = text.split(/\n\s*\n/);
  const marked = useMarked(paras);
  return <div className="prose body">{paras.map((p, i) => <p key={i}><Worded text={p} segs={marked?.[i]} /></p>)}</div>;
}

/** One paragraph of research (e.g. a short answer), with its money words explained. */
export function WordedText({ text, className }: { text: string; className?: string }) {
  const marked = useMarked([text]);
  return <p className={className}><Worded text={text} segs={marked?.[0]} /></p>;
}

/** The sentence, with the word itself picked out. */
export function Quote({ context, word }: { context: string; word: string }) {
  const [segs] = markWords([context]);
  return (
    <blockquote className="word-quote">
      {segs!.map((s, i) => (s.word === word ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>))}
    </blockquote>
  );
}

function WordSheet({ word, context, reportId, ticker, where, onClose }: Open & { reportId?: string; ticker?: string; where: string; onClose: () => void }) {
  const w = plainWord(word);
  const known = !!useWords().known[word]?.on;
  if (!w) return null;
  return (
    <Sheet open onClose={onClose} title={w.label}>
      <div className="stack" style={{ gap: 16 }}>
        <p className="word-meaning">{w.meaning}</p>

        {context && (
          <div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>In {where}</div>
            <Quote context={context} word={word} />
          </div>
        )}

        {w.why && (
          <div className="word-why">
            <span className="word-why-icon" aria-hidden="true"><Icon name="sparkle" size={15} /></span>
            <p><b>Why it matters · </b>{w.why}</p>
          </div>
        )}

        {((w.metric && reportId) || w.learn) && (
          <div className="stack" style={{ gap: 8 }}>
            {w.metric && reportId && (
              <a className="btn block" href={href({ name: 'report', id: reportId, tab: 'numbers', focus: [w.metric] })} onClick={onClose}>
                {ticker ? `See ${ticker}’s number` : 'See the number'} <Icon name="chevron" size={16} />
              </a>
            )}
            {w.learn && (
              <a className="btn ghost block" href={href({ name: 'learn', term: w.learn })} onClick={onClose}>
                <Icon name="book" size={18} /> More in Investing words
              </a>
            )}
          </div>
        )}

        <KnowThis id={word} label={w.label} known={known} />

        <p className="faint" style={{ fontSize: 12, margin: 0 }}>
          A general meaning, written for the app.{context ? ` The sentence above is how ${where} uses it.` : ''}
        </p>
      </div>
    </Sheet>
  );
}

/**
 * "I know this one": the word stops being underlined in the research (here and on your other devices).
 * Undo sits right where the button was, and Learn → Words you looked up can bring it back later.
 */
export function KnowThis({ id, label, known, compact, onFlip }: { id: string; label: string; known: boolean; compact?: boolean; onFlip?: (on: boolean) => void }) {
  const undoRef = useRef<HTMLButtonElement>(null);
  const knowRef = useRef<HTMLButtonElement>(null);
  const flipped = useRef(false);
  useEffect(() => {
    if (!flipped.current) return;
    flipped.current = false;
    (known ? undoRef : knowRef).current?.focus();
  }, [known]);
  const flip = (on: boolean) => { flipped.current = true; onFlip?.(on); knowWord(id, on); };

  if (!known) {
    return (
      <button ref={knowRef} type="button" className={`btn ghost${compact ? ' small' : ' block'} know-btn`} onClick={() => flip(true)}>
        <Icon name="check" size={compact ? 14 : 18} /> I know this word
      </button>
    );
  }
  return (
    <div className="know-done" role="status">
      <p><b>Got it.</b> “{label}” won’t be underlined in the research any more{compact ? '' : ' — you can bring it back from Learn'}.</p>
      <button ref={undoRef} type="button" className="btn ghost know-undo" onClick={() => flip(false)}>Underline it again</button>
    </div>
  );
}
