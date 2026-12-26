import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api, onAccountChange, useDemo, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { weekFromApp } from '../../lib/notify.ts';
import {
  cleanMark, foldedLine, markSeen, newlyDue, recordVisit, sinceLine, sinceRows, sinceStart, visibleRows, type SinceRow, type VisitMark,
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
  /**
   * Where the strip goes, decided once per visit to the screen (null until then): above the pick when it's ready in
   * time, below it when it isn't — so the pick never jumps down while you're reading or tapping it.
   */
  place: 'above' | 'below' | null;
  markAsSeen: () => void;
  /** Keys of the rows in the strip (shown, or named in its last line) — For you leaves those out so nothing shows twice. */
  listed: ReadonlySet<string>;
}

/** How long Today waits for the strip once the pick itself has loaded. */
const WAIT_MS = 400;
/** The visit whose folded rows you opened: still open when you come back from one of them. */
let openedFor: string | null = null;
onAccountChange(() => { openedFor = null; });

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
  const { data: tips, error: tipsError } = useResource('tips', api.tips);
  const { data: reports, error: reportsError } = useResource('reports', api.reports);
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

  const [place, setPlace] = useState<SinceVisitState['place']>(null);
  const ready = !since || !!reportsError || (!!reports && (!!tips || !!tipsError) && !!look);
  const has = rows.length > 0;
  // Before paint, so coming back to Today (everything already loaded) never flashes a placeholder.
  useLayoutEffect(() => {
    if (!today || place) return;
    if (ready) { setPlace(has ? 'above' : 'below'); return; }
    const t = setTimeout(() => setPlace(has ? 'above' : 'below'), WAIT_MS);
    return () => clearTimeout(t);
  }, [today, place, ready, has]);

  return { since, rows, seen, place, listed, markAsSeen: () => { setMark(markSeen()); setSeen(true); } };
}

/**
 * Today's "Since your last visit": what's new for you since you last opened Today — the place a tap on the 9:00 note
 * (daily or the Sunday summary) lands. Hidden on your first visit, while loading, and when nothing is new.
 */
export function SinceVisit({ state }: { state: SinceVisitState }) {
  const { since, rows, seen, markAsSeen } = state;
  const visit = since?.start.toISOString() ?? null;
  const [open, setOpen] = useState(() => visit !== null && openedFor === visit);
  const headingId = useId();
  const listId = useId();
  const moreRef = useRef<HTMLUListElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  // After "Mark as seen" the button is gone: keep keyboard and screen reader users on the confirmation.
  useEffect(() => { if (seen) doneRef.current?.focus({ preventScroll: true }); }, [seen]);

  if (seen) {
    return (
      <p className="since-done muted" role="status" tabIndex={-1} ref={doneRef}>
        <Icon name="check" size={16} /> All caught up. New things will show here.
      </p>
    );
  }
  if (!since || !rows.length) return null;
  const { shown, folded } = visibleRows(rows);
  const list = open ? rows : shown;

  return (
    <section className="card since rise" aria-labelledby={headingId}>
      <div className="since-head">
        <div>
          <h2 id={headingId} className="eyebrow since-title">Since your last visit</h2>
          <p className="faint since-when">{sinceLine(since, rows.length)}</p>
        </div>
        <button type="button" className="btn small ghost since-seen" onClick={markAsSeen}>Mark as seen</button>
      </div>
      <ul id={listId} className="since-list" ref={moreRef}>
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
      {folded.length > 0 && (
        <button type="button" className="since-more" aria-expanded={open} aria-controls={listId} onClick={() => {
          openedFor = open ? null : visit;
          setOpen(!open);
          // Move focus to the first newly shown row so keyboard and screen reader users land on it.
          if (!open) requestAnimationFrame(() => moreRef.current?.querySelectorAll('a')[shown.length]?.focus());
        }}>
          <span>{open ? 'Show less' : foldedLine(folded)}</span>
          <Icon name="chevron" size={16} />
        </button>
      )}
    </section>
  );
}
