import { useMemo, useState } from 'react';
import { href } from '../../app/router.ts';
import { ROUND_SIZE, callPatterns, futureNotes, noteSource } from '../../lib/lookBack.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useLookBack } from './useLookBack.ts';

/** Notes shown before "Show all". */
const FIRST = 3;

/**
 * "Your rules from experience" on Learn: every line you left for future you when you looked back at a call, and the
 * patterns in your reasons. Hidden until you've made a call — the course and practice come first.
 */
export function YourRulesCard() {
  const look = useLookBack();
  const [all, setAll] = useState(false);
  const notes = useMemo(() => (look ? futureNotes(look.log) : []), [look]);
  const patterns = useMemo(() => (look ? callPatterns(look.calls, look.log) : []), [look]);
  if (!look || !look.calls.length) return null;
  const shown = all ? notes : notes.slice(0, FIRST);
  const due = look.due.length;

  return (
    <section id="your-rules" className="card stack rules-card" style={{ gap: 14 }} aria-labelledby="rules-title">
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="practice-card-icon" aria-hidden="true"><Icon name="anchor" size={18} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>From your look-backs</div>
          <h2 id="rules-title" className="title-m" style={{ marginTop: 2 }}>Your rules from experience</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
            {notes.length
              ? 'Lines you wrote for future you after looking back at a call. They come back when you make the same kind of call.'
              : 'When you look back at a month-old call, leave a line for future you. Your lines collect here and come back at your next decision.'}
          </p>
        </div>
      </div>

      {notes.length > 0 && (
        <ul className="rules-notes" aria-label={`Your notes, ${notes.length} in all`}>
          {shown.map((n) => (
            <li key={n.id}>
              <q>{n.lesson}</q>
              <span className="faint">{noteSource(n)}</span>
            </li>
          ))}
        </ul>
      )}
      {notes.length > FIRST && (
        <button className="btn ghost rules-more" aria-expanded={all} onClick={() => setAll((x) => !x)}>
          {all ? 'Show fewer' : `Show all ${notes.length} notes`}
        </button>
      )}

      {patterns.length > 0 && (
        <div className="rules-patterns">
          <h3 className="label-s">Patterns in your calls</h3>
          <ul>
            {patterns.map((p) => (
              <li key={p.id}><b>{p.text}</b><span className="faint">{p.detail}</span></li>
            ))}
          </ul>
          <p className="faint rules-hint">A pattern isn’t good or bad — it shows what you weigh most. Ask yourself if that’s what you mean to weigh.</p>
        </div>
      )}

      {due > 0 ? (
        <a className={`btn block${notes.length ? '' : ' primary'}`} href={href({ name: 'lookback' })}>
          Look back on {due === 1 ? '1 call' : `${Math.min(due, ROUND_SIZE)} calls`} · about {Math.min(due, ROUND_SIZE)} min
        </a>
      ) : look.next ? (
        <p className="faint rules-hint">Your next call is ready to look back on in {look.next.inDays} {look.next.inDays === 1 ? 'day' : 'days'}.</p>
      ) : null}
    </section>
  );
}
