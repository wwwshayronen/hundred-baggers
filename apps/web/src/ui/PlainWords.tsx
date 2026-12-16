import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { href } from '../app/router.ts';
import { markWords, plainWord, type Segment } from '../lib/plainWords.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';

/**
 * "Money words, in plain words": inside a report, finance words in Claude's sentences get a quiet
 * dotted underline; a tap opens what the word means, the sentence it came from, and where to read more.
 * Outside a <PlainWordsProvider> text renders exactly as before.
 */
interface Open { word: string; context?: string }
interface Ctx { open: (o: Open) => void }
const WordsContext = createContext<Ctx | null>(null);

export function PlainWordsProvider({ reportId, ticker, children }: { reportId: string; ticker: string; children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const value = useMemo<Ctx>(() => ({ open: setOpen }), []);
  const close = useCallback(() => setOpen(null), []);
  return (
    <WordsContext.Provider value={value}>
      {children}
      {open && <WordSheet {...open} reportId={reportId} ticker={ticker} onClose={close} />}
    </WordsContext.Provider>
  );
}

/** Mark a group of texts once (first time each word appears); plain segments when there's no provider. */
export function useMarked(texts: string[]): Segment[][] | null {
  const on = !!useContext(WordsContext);
  const key = texts.join('\u0000');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (on ? markWords(texts) : null), [on, key]);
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
          <button key={i} type="button" className="word" aria-haspopup="dialog"
            aria-label={`${s.text} — what does it mean?`}
            title={w?.label}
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

/** The sentence, with the word itself picked out. */
function Quote({ context, word }: { context: string; word: string }) {
  const [segs] = markWords([context]);
  return (
    <blockquote className="word-quote">
      {segs!.map((s, i) => (s.word === word ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>))}
    </blockquote>
  );
}

function WordSheet({ word, context, reportId, ticker, onClose }: Open & { reportId: string; ticker: string; onClose: () => void }) {
  const w = plainWord(word);
  if (!w) return null;
  return (
    <Sheet open onClose={onClose} title={w.label}>
      <div className="stack" style={{ gap: 16 }}>
        <p className="word-meaning">{w.meaning}</p>

        {context && (
          <div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>In {ticker}’s research</div>
            <Quote context={context} word={word} />
          </div>
        )}

        {w.why && (
          <div className="word-why">
            <span className="word-why-icon" aria-hidden="true"><Icon name="sparkle" size={15} /></span>
            <p><b>Why it matters · </b>{w.why}</p>
          </div>
        )}

        {(w.metric || w.learn) && (
          <div className="stack" style={{ gap: 8 }}>
            {w.metric && (
              <a className="btn block" href={href({ name: 'report', id: reportId, tab: 'numbers', focus: [w.metric] })} onClick={onClose}>
                See {ticker}’s number <Icon name="chevron" size={16} />
              </a>
            )}
            {w.learn && (
              <a className="btn ghost block" href={href({ name: 'learn', term: w.learn })} onClick={onClose}>
                <Icon name="book" size={18} /> More in Investing words
              </a>
            )}
          </div>
        )}

        <p className="faint" style={{ fontSize: 12, margin: 0 }}>
          A general meaning, written for the app. The sentence above is how {ticker}’s research uses it.
        </p>
      </div>
    </Sheet>
  );
}
