import { useEffect, useMemo, useRef, useState } from 'react';
import { readMinutes, storyParts } from '../../lib/storyParts.ts';
import { storage } from '../../lib/storage.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Worded, WordedParagraphs, WordsHint, useMarked } from '../../ui/PlainWords.tsx';

/** You chose to read stories whole: the next one opens that way too (on this device). */
const WHOLE_KEY = 'hb.storyWhole';

/**
 * The story as headed parts: the point of each is always in view, the rest is a tap away — or all of it at once.
 * `openAll` changes when the listening player points here, so what's being read is on screen.
 */
export function StoryCard({ story, openAll }: { story: string; openAll?: number }) {
  const parts = useMemo(() => storyParts(story), [story]);
  const foldable = parts?.flatMap((p, i) => (p.rest.length ? [i] : [])) ?? [];
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set(storage.get(WHOLE_KEY, false) ? foldable : []));
  // Marked together, in reading order, so a money word is underlined once in the whole story.
  const marked = useMarked(parts ? parts.flatMap((p) => [p.lead, ...p.rest]) : []);
  const card = useRef<HTMLElement>(null);
  const showAll = () => setOpen(new Set(foldable));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (openAll) showAll(); }, [openAll]);

  const whole = open.size === foldable.length;
  const toggle = (i: number) => {
    const next = new Set(open);
    if (!next.delete(i)) next.add(i);
    setOpen(next);
  };
  const toggleAll = () => {
    storage.set(WHOLE_KEY, !whole);
    if (!whole) { showAll(); return; }
    setOpen(new Set());
    // Everything above the button just folded away: come back to the top of the story instead of landing far below it.
    requestAnimationFrame(() => card.current?.scrollIntoView({ block: 'start' }));
  };

  let at = 0;
  return (
    <section className="card rise story" data-spot="story" ref={card} aria-labelledby="story-title">
      <h2 className="eyebrow" id="story-title" style={{ marginBottom: 8 }}>The story</h2>
      <WordsHint texts={parts ? parts.flatMap((p, i) => [p.lead, ...(open.has(i) ? p.rest : [])]) : [story]} />
      {!parts ? <WordedParagraphs text={story} /> : (
        <>
          {parts.map((p, i) => {
            const first = at;
            at += 1 + p.rest.length;
            const on = open.has(i);
            return (
              <div key={i} className="story-part">
                <h3 className="title-m">
                  {p.rest.length ? (
                    <button type="button" className="story-head" aria-expanded={on} onClick={() => toggle(i)}>
                      <span>{p.title}</span>
                      <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
                    </button>
                  ) : <span className="story-head">{p.title}</span>}
                </h3>
                <div className="prose">
                  <p className="story-lead"><Worded text={p.lead} segs={marked?.[first]} /></p>
                  {on && p.rest.map((t, n) => <p key={n} className="body story-more"><Worded text={t} segs={marked?.[first + 1 + n]} /></p>)}
                </div>
              </div>
            );
          })}
          {foldable.length > 0 && (
            <button type="button" className="btn ghost block story-all" onClick={toggleAll}>
              {whole ? 'Show only the main points' : `Read the whole story · ${readMinutes(story)} min`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
