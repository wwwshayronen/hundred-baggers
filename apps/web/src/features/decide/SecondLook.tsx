import { useState } from 'react';
import { PORTFOLIO_SIZE, type Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import type { SoftCall } from '../../lib/decisionNote.ts';
import { sinceCall, withReview, review, emptyLog } from '../../lib/lookBack.ts';
import { askLine, lookCards, waitingFor, watchCall, type LookCard, type WatchedStock } from '../../lib/secondLook.ts';
import { callReason } from '../../lib/sellCheck.ts';
import { SECOND_LOOK_DAYS } from '../../lib/watchBench.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { CallSheet } from './CallSheet.tsx';
import { DecideSheet } from './DecideSheet.tsx';

const MONTHS = Math.round(SECOND_LOOK_DAYS / 30);

/** What each new call does from here. */
const EFFECT: Record<SoftCall, string> = {
  watchlist: 'It stays on your watchlist with the new reason, and the two months start again.',
  pass: 'It moves to Passed, with your reason if you add one. You can change your mind any time.',
};

/**
 * "A second look" at a stock on your watchlist: what you were waiting for, what the research says about exactly that,
 * where to look it up, and three answers that each finish the job. Null stock = closed.
 */
export function SecondLook({ stock, onClose }: { stock: WatchedStock | null; onClose: () => void }) {
  return stock ? <Look key={stock.id} stock={stock} onClose={onClose} /> : null;
}

function Look({ stock: s, onClose }: { stock: WatchedStock; onClose: () => void }) {
  const { data: report, error } = useResource<Report>(`report:${s.id}`, () => api.report(s.id));
  const { data: holdings } = useResource('portfolio', api.portfolio);
  /** What opened from here: the sheets take turns, so there's never one on top of another. */
  const [next, setNext] = useState<'add' | SoftCall | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const openSlots = holdings ? PORTFOLIO_SIZE - holdings.length : null;
  const kinds = waitingFor(s);
  const loading = !report && !error;
  const said = callReason(s);
  const dives = report ? sinceCall(watchCall(s), report).filter((x) => x.kind === 'dive') : [];

  const wait = async () => {
    setBusy(true);
    try {
      await api.saveLookBack(withReview(emptyLog(), review(watchCall(s), 'same', '')));
      invalidate('lookback');
      toast(`Still on your watchlist. My 10 asks again in ${MONTHS} months`);
      onClose();
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  };
  const confirmCall = async (c: SoftCall, note: string) => {
    try {
      await api.decide(s.id, { action: c, note: note || undefined });
      invalidate('today', 'reports', `report:${s.id}`);
      toast(c === 'pass' ? `${s.ticker} moved to Passed` : `Saved. My 10 asks again in ${MONTHS} months`);
      onClose();
    } catch (e) {
      toast((e as Error).message); // the sheet stays open with what you wrote
    }
  };

  if (next === 'add' && report) return <DecideSheet report={report} open onClose={onClose} />;
  if (next === 'pass' || next === 'watchlist') {
    return <CallSheet report={s} call={next} effect={EFFECT[next]} onClose={() => setNext(null)} onConfirm={confirmCall} />;
  }

  return (
    <Sheet open onClose={onClose} title={`${s.ticker}: a second look`}>
      <div className="second-look">
        {said && <blockquote className="decided-note"><span className="faint">{said.label === 'Why you sold' ? said.label : 'You were waiting for'}</span>{said.text}</blockquote>}

        {loading ? <div className="skeleton" style={{ height: 220 }} role="status" aria-label="Loading the research" /> : (
          <>
            {dives.length > 0 && (
              <section className="look-card">
                <h3>New from Claude since then</h3>
                {dives.slice(-2).map((d) => <p key={d.day}><b>{d.text.replace(/^New research: /, '')}</b>{d.detail && <> {d.detail}</>}</p>)}
                <a className="check-look" href={href({ name: 'report', id: s.id, tab: 'dives' })} onClick={onClose}>Read the deep dives <Icon name="chevron" size={14} /></a>
              </section>
            )}
            {lookCards(s, report ?? null, openSlots).map((c) => <Card key={c.kind} card={c} onLeave={onClose} />)}
          </>
        )}

        <section className="look-answers" aria-labelledby="look-ask">
          <h3 id="look-ask">{askLine(kinds, s.ticker)}</h3>
          <button className="lesson-option" onClick={() => void wait()} disabled={busy}>
            <Icon name="bell" size={20} />
            <span><b>{kinds[0] === 'none' || kinds[0] === 'sold' ? 'Keep watching' : 'Not yet, keep waiting'}</b><span className="faint">My 10 asks again in {MONTHS} months</span></span>
          </button>
          <button className="lesson-option" onClick={() => setNext('add')} disabled={busy || !report}>
            <Icon name="plus" size={20} />
            <span>
              <b>{kinds[0] === 'none' || kinds[0] === 'sold' ? 'I want to add it' : 'Yes, I want to add it'}</b>
              <span className="faint">{!report && !loading ? 'Its research couldn’t load, so this has to wait'
                : openSlots === 0 ? 'Your 10 are full, so you’d choose which one leaves' : 'A few honest questions first'}</span>
            </span>
          </button>
          <button className="lesson-option" onClick={() => setNext('pass')} disabled={busy}>
            <Icon name="x" size={20} />
            <span><b>I don’t want it any more</b><span className="faint">Moves it to Passed</span></span>
          </button>
          <button className="btn ghost block" onClick={() => setNext('watchlist')} disabled={busy}>
            {said ? 'I’m waiting for something else now' : 'Write down what I’m waiting for'}
          </button>
        </section>
      </div>
    </Sheet>
  );
}

function Card({ card: c, onLeave }: { card: LookCard; onLeave: () => void }) {
  return (
    <section className="look-card" data-kind={c.kind}>
      <h3>{c.title}</h3>
      {c.lines.map((l) => <p key={l}>{l}</p>)}
      {c.points?.map((g) => <div key={g.label}><div className="check-kind">{g.label}</div><ul>{g.items.map((x) => <li key={x}>{x}</li>)}</ul></div>)}
      {c.link && ('url' in c.link
        ? <a className="check-look" href={c.link.url} target="_blank" rel="noopener noreferrer">{c.link.label} <Icon name="external" size={14} /><span className="sr-only"> (opens a web search)</span></a>
        : <a className="check-look" href={href(c.link.to)} onClick={onLeave}>{c.link.label} <Icon name="chevron" size={14} /></a>)}
    </section>
  );
}
