import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { api, useDemo, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { weekFromApp } from '../../lib/notify.ts';
import {
  cleanMark, markSeen, newlyDue, recordVisit, sinceLine, sinceRows, sinceStart, visibleRows, type SinceRow, type VisitMark,
} from '../../lib/sinceVisit.ts';
import { storage } from '../../lib/storage.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useLookBack } from '../lookback/useLookBack.ts';

/** Kept on this device (the demo keeps its own, and starts as if you were last here 3 days ago). */
const visitKey = (demo: boolean) => (demo ? 'hb.visit.demo' : 'hb.visit');

/** Record this visit once per mount and keep the mark it produced, so the strip doesn't change under you. */
function useVisitMark(demo: boolean): [VisitMark, (m: VisitMark) => void] {
  const [mark, setMark] = useState<VisitMark>(() => {
    const now = new Date();
    const stored = cleanMark(storage.get<unknown>(visitKey(demo), null));
    const seed = demo && !stored ? { last: new Date(now.getTime() - 3 * 864e5).toISOString() } : stored;
    const next = recordVisit(seed, now);
    storage.set(visitKey(demo), next);
    return next;
  });
  const save = (m: VisitMark) => { storage.set(visitKey(demo), m); setMark(m); };
  return [mark, save];
}

export interface SinceVisitState {
  since: { start: Date; capped: boolean } | null;
  rows: SinceRow[];
  seen: boolean;
  markAsSeen: () => void;
  /** Keys of the rows on screen right now — For you leaves those out so nothing shows twice. */
  listed: ReadonlySet<string>;
}

const NO_LEADS: readonly string[] = [];
const NONE: ReadonlySet<string> = new Set();

/**
 * What the strip shows, kept by Today so "For you" can see it too (see `todayFocus`'s `listedAbove`).
 * Records this visit once per mount.
 */
export function useSinceVisit(todayPickId?: string, leadIds: readonly string[] = NO_LEADS): SinceVisitState {
  const demo = useDemo();
  const [mark, setMark] = useVisitMark(demo);
  const [seen, setSeen] = useState(false);

  const { data: today } = useResource('today', api.today);
  const { data: tips } = useResource('tips', api.tips);
  const { data: reports } = useResource('reports', api.reports);
  const look = useLookBack();

  const since = useMemo(() => sinceStart(mark), [mark]);
  const rows = useMemo(() => {
    if (!since || !today || !reports) return [];
    const week = weekFromApp({
      deepDives: today.deepDives, tips: tips ?? [], reports,
      lookBacks: look ? newlyDue(look.due, since.start) : 0,
      since: since.start,
    });
    return sinceRows(week, todayPickId, leadIds);
  }, [since, today, tips, reports, look, todayPickId, leadIds.join()]);
  const listed = useMemo(() => (seen || !rows.length ? NONE : new Set(rows.map((r) => r.key))), [seen, rows]);

  return { since, rows, seen, listed, markAsSeen: () => { setMark(markSeen()); setSeen(true); } };
}

/**
 * Today's "Since your last visit": what's new for you since you last opened Today — the place a tap on the 9:00 note
 * (daily or the Sunday summary) lands. Hidden on your first visit, while loading, and when nothing is new.
 */
export function SinceVisit({ state }: { state: SinceVisitState }) {
  const { since, rows, seen, markAsSeen } = state;
  const [open, setOpen] = useState(false);
  const headingId = useId();
  const moreRef = useRef<HTMLUListElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  // After "Mark as seen" the button is gone: keep keyboard and screen reader users on the confirmation.
  useEffect(() => { if (seen) doneRef.current?.focus({ preventScroll: true }); }, [seen]);

  if (seen) {
    return (
      <p className="since-done muted" role="status" tabIndex={-1} ref={doneRef}>
        <Icon name="check" size={16} /> All caught up — new things will show here next time.
      </p>
    );
  }
  if (!since || !rows.length) return null;
  const { shown, more } = visibleRows(rows);
  const list = open ? rows : shown;

  return (
    <section className="card since rise" aria-labelledby={headingId}>
      <div className="since-head">
        <div>
          <h2 id={headingId} className="eyebrow since-title">Since your last visit<span className="sr-only">: {rows.length} new</span></h2>
          <p className="faint since-when">{sinceLine(since)}</p>
        </div>
        <span className="since-count" aria-hidden="true">{rows.length}</span>
      </div>
      <ul className="since-list" ref={moreRef}>
        {list.map((r) => (
          <li key={r.key}>
            <a className={`since-row${r.yours ? ' yours' : ''}`} href={href(r.to)}>
              <span className="since-icon" aria-hidden="true"><Icon name={r.icon} size={18} /></span>
              <span className="since-text"><b>{r.title}</b><span className="faint">{r.sub}</span></span>
              <Icon name="chevron" size={16} />
            </a>
          </li>
        ))}
      </ul>
      <div className="since-foot">
        {more > 0 && !open && (
          <button type="button" className="btn small ghost" aria-expanded="false" onClick={() => {
            setOpen(true);
            // Move focus to the first newly shown row so keyboard and screen reader users land on it.
            requestAnimationFrame(() => moreRef.current?.querySelectorAll('a')[shown.length]?.focus());
          }}>
            Show {more} more
          </button>
        )}
        <button type="button" className="btn small ghost since-seen" onClick={markAsSeen}>
          Mark as seen
        </button>
      </div>
    </section>
  );
}
