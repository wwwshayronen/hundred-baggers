import { useState } from 'react';
import { href } from '../../app/router.ts';
import { agoText } from '../../lib/lookBack.ts';
import { plainWord } from '../../lib/plainWords.ts';
import { knowWord, knownIds, useWords, type LookedUp } from '../../lib/wordsLog.ts';
import { WORDS_MIN, lastRoundLine, roundSize } from '../../lib/wordsQuiz.ts';
import { Icon } from '../../ui/Icon.tsx';
import { KnowThis, Quote } from '../../ui/PlainWords.tsx';

/** Words shown before "Show all". */
const FIRST = 4;

/**
 * "Words you looked up" on Learn: every money word you opened in the research, newest first, with the sentence you
 * met it in — and the words you said you know, each one tap from being underlined again.
 */
export function WordsCard() {
  const words = useWords();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  // A word you mark as known here stays in its row (with its undo) until you leave Learn, so nothing jumps away.
  const [kept, setKept] = useState<Set<string>>(() => new Set());
  const learning = words.looked.filter((l) => !words.known[l.id]?.on || kept.has(l.id));
  const known = knownIds(words).filter((id) => !kept.has(id)).map((id) => plainWord(id)!).filter(Boolean);
  const shown = all ? learning : learning.slice(0, FIRST);
  const empty = !learning.length && !known.length;

  return (
    <section id="your-words" className="card stack words-card" style={{ gap: 14 }} aria-labelledby="words-title">
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="practice-card-icon" aria-hidden="true"><Icon name="book" size={18} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>From the research you read</div>
          <h2 id="words-title" className="title-m" style={{ marginTop: 2 }}>Words you looked up</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
            {empty
              ? 'In a stock’s research, money words have a dotted underline. Tap one, and it’s kept here with the sentence you found it in.'
              : learning.length
                ? `${learning.length} ${learning.length === 1 ? 'word' : 'words'} you opened in the research, newest first. Tap one to read it again.`
                : 'You know every word you looked up. New ones you open will show up here.'}
          </p>
        </div>
      </div>

      {learning.length > 0 && (
        <ul className="words-list" aria-label="Words you looked up">
          {shown.map((l) => (
            <Row key={l.id} l={l} known={!!words.known[l.id]?.on} open={open === l.id}
              onToggle={() => setOpen((x) => (x === l.id ? null : l.id))}
              onKnow={() => setKept((k) => new Set(k).add(l.id))} />
          ))}
        </ul>
      )}
      {learning.length > FIRST && (
        <button className="btn ghost rules-more" aria-expanded={all} onClick={() => setAll((x) => !x)}>
          {all ? 'Show fewer' : `Show all ${learning.length} words`}
        </button>
      )}

      {learning.length > 0 && <Remember />}

      {known.length > 0 && (
        <div className="words-known">
          <h3 className="label-s">Words you know · not underlined</h3>
          <ul aria-label="Words you know">
            {known.map((w) => (
              <li key={w.id}>
                <span>{w.label}</span>
                <button type="button" className="btn small ghost" aria-label={`Underline “${w.label}” again`} onClick={() => knowWord(w.id, false)}>
                  Underline again
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** "Do you remember?" — a quick round on these words, once there are enough of them to ask about. */
function Remember() {
  const words = useWords();
  const size = roundSize(words);
  const learning = words.looked.filter((l) => !words.known[l.id]?.on).length;
  if (!size) {
    const more = WORDS_MIN - learning;
    return <p className="faint words-remember-soon">Open {more === 1 ? 'one more word' : `${more} more words`} in the research to practice them in a quick round.</p>;
  }
  const last = lastRoundLine(words);
  return (
    <div className="words-remember">
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>Do you remember?</b>
        <span className="faint">{last ?? `${size} of your words · about a minute`}</span>
      </div>
      <a className="btn small" href={href({ name: 'words' })} aria-label={`Do you remember? Practice ${size} of your words`}>
        {last ? 'Practice again' : 'Practice'}
      </a>
    </div>
  );
}

function Row({ l, known, open, onToggle, onKnow }: { l: LookedUp; known: boolean; open: boolean; onToggle: () => void; onKnow: () => void }) {
  const w = plainWord(l.id)!;
  const panel = `word-panel-${l.id}`;
  const where = [l.ticker ? `In ${l.ticker}’s research` : null, agoText(l.at), l.times > 1 ? `${l.times} times` : null].filter(Boolean).join(' · ');
  return (
    <li className="words-row">
      <button className="learn-head" aria-expanded={open} aria-controls={panel} onClick={onToggle}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{w.label}</b>{known && <span className="words-known-tag">You know it</span>}
          <span className="faint" style={{ display: 'block', fontSize: 12 }}>{where}</span>
        </span>
        <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
      </button>
      {open && (
        <div id={panel} className="learn-body stack" style={{ gap: 12 }}>
          <p className="body" style={{ margin: 0 }}>{w.meaning}</p>
          {l.context && (
            <div>
              <div className="label-s" style={{ marginBottom: 6 }}>Where you met it</div>
              <Quote context={l.context} word={l.id} />
            </div>
          )}
          <div className="words-row-actions">
            {l.reportId && (
              <a className="btn ghost small" href={href({ name: 'report', id: l.reportId, tab: 'story' })}>
                Open {l.ticker ?? 'the'} research <Icon name="chevron" size={14} />
              </a>
            )}
            {w.learn && (
              <a className="btn ghost small" href={href({ name: 'learn', term: w.learn })}>
                <Icon name="book" size={14} /> More in Investing words
              </a>
            )}
          </div>
          <KnowThis id={l.id} label={w.label} known={known} compact onFlip={(on) => on && onKnow()} />
        </div>
      )}
    </li>
  );
}
