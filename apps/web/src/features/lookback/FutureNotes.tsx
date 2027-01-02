import { useMemo } from 'react';
import { href } from '../../app/router.ts';
import { noteSource, notesFor, type NoteMoment } from '../../lib/lookBack.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useLookBack } from './useLookBack.ts';

/**
 * Right before a decision (Add to my 10, Watchlist / Pass, the sell check): the lines you left for future you when
 * you looked back at the same kind of call. Nothing until you've written one.
 */
export function FutureNotes({ moment, about, ticker }: { moment: NoteMoment; about?: string; ticker?: string }) {
  const look = useLookBack();
  const { notes, total } = useMemo(() => (look ? notesFor(look.log, moment, about) : { notes: [], total: 0 }), [look, moment, about]);
  if (!notes.length) return null;
  const onThis = notes[0]!.id === about;
  return (
    <section className="future-notes" aria-labelledby={`future-notes-${moment}`}>
      <h2 id={`future-notes-${moment}`} className="future-notes-title">
        <Icon name="anchor" size={14} strokeWidth={2.2} />
        {onThis && ticker ? `Your note on ${ticker}` : 'You told future you'}
      </h2>
      <ul>
        {notes.map((n) => (
          <li key={n.id}>
            <q>{n.lesson}</q>
            <span className="faint">{noteSource(n, undefined, n.id !== about)}</span>
          </li>
        ))}
      </ul>
      {total > notes.length && (
        <a className="future-notes-all" href={href({ name: 'learn', term: 'your-rules' })}>See all {total} notes <Icon name="chevron" size={12} /></a>
      )}
    </section>
  );
}
