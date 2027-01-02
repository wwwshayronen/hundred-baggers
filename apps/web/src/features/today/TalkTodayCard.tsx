import { useState } from 'react';
import { href } from '../../app/router.ts';
import { agoText } from '../../lib/lookBack.ts';
import { talksWaiting } from '../../lib/talks.ts';
import { useToast } from '../../ui/Toast.tsx';
import { TalkNoteSheet } from '../share/TalkNote.tsx';
import { setAsked, useTalks } from '../share/useTalks.ts';

/** Today: a day or more after you sent a stock to someone — did they answer? */
export function TalkTodayCard({ pickId }: { pickId?: string }) {
  const waiting = talksWaiting(useTalks() ?? {}, new Date(), pickId);
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const w = waiting[0];
  if (!w) return null;
  return (
    <section className="card rise stack" style={{ gap: 12 }} aria-labelledby="talk-today">
      <div>
        <h2 id="talk-today" className="title-m">What did they say about {w.ticker}?</h2>
        <p className="muted" style={{ fontSize: 14, margin: '4px 0 0' }}>You sent it to someone {agoText(w.askedAt)}. Note their answer while you remember it.</p>
      </div>
      <button className="btn primary block" onClick={() => setOpen(true)}>Note their answer</button>
      <div className="row" style={{ gap: 8 }}>
        <a className="btn ghost" style={{ flex: 1 }} href={href({ name: 'report', id: w.id, tab: 'story', focus: ['call'] })}>See the report</a>
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => setAsked(w, null).catch((e: Error) => toast(e.message))}>No answer</button>
      </div>
      {open && <TalkNoteSheet stock={w} onClose={() => setOpen(false)} />}
    </section>
  );
}
