import { useEffect, useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, onAccountChange, invalidate, useResource } from '../../api/index.ts';
import type { ReportSummary } from '../../api/types.ts';
import { href, leaveLink, leaveTo } from '../../app/router.ts';
import type { SoftCall } from '../../lib/decisionNote.ts';
import { relativeDay } from '../../lib/format.ts';
import { balancedPoints } from '../../lib/talkItOver.ts';
import {
  OUTCOME_LABEL, catchUp, currentId, startWalk, waitingPicks, walkSummary, withOutcome,
  type Walk, type WalkEntry, type WalkOutcome,
} from '../../lib/undecided.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { ScoreRing } from '../../ui/ScoreRing.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { CallSheet } from '../decide/CallSheet.tsx';
import { DecideSheet } from '../decide/DecideSheet.tsx';
import { DigSheet } from '../decide/DigSheet.tsx';
import { BuyHeadsUp } from '../decide/HowToBuy.tsx';
import { useAskClaude } from '../decide/useAskClaude.ts';
import { useOtherDigs } from '../decide/useOtherDigs.ts';
import { FitButton } from '../report/FitSheet.tsx';

/** The round in progress, kept while you read a full report (or close the screen), so you come back to the same pick. */
let latest: Walk | null = null;
/** You opened a report from here: Back returns to this page, even when it's the finished round. */
let reading = false;
/** Left for later since the app opened: they come back after everything else. */
const later = new Set<string>();

/** When the account changes: a round belongs to whoever started it. */
function forgetWalk() {
  latest = null;
  reading = false;
  later.clear();
}
onAccountChange(forgetWalk);

const openedReport = () => { reading = true; };
const goHistory = () => leaveTo({ name: 'history' });

/** What a call on an *earlier* pick does (Today's wording is about tomorrow's new pick). */
const EFFECT: Record<SoftCall, string> = {
  watchlist: 'It moves to your watchlist, with your reason if you add one. Nothing is bought.',
  pass: 'It moves to Passed, with your reason if you add one. You can change your mind any time.',
};

/** Picks waiting on your call, one after another (#/undecided). Full screen, like the look-back. */
export function UndecidedScreen() {
  const { data: reports, error, reload } = useResource('reports', api.reports);
  const [walk, setWalk] = useState<Walk | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!reports || walk) return;
    const back = latest && (reading || currentId(latest)) ? catchUp(latest, reports) : null;
    setWalk(back?.ids.length ? back : startWalk(reports, later));
  }, [reports, walk]);

  useEffect(() => {
    if (!walk) return;
    latest = walk;
    reading = false;
  }, [walk]);

  const at = walk?.done.length ?? 0;
  const moved = useRef(false);
  useEffect(() => {
    if (!walk) return;
    // The first pick is announced by the page itself; after that, focus follows you to the next one.
    if (moved.current) { window.scrollTo({ top: 0 }); headingRef.current?.focus({ preventScroll: true }); }
    moved.current = true;
  }, [walk, at]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') goHistory(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const id = walk ? currentId(walk) : undefined;
  const pick = id ? reports?.find((r) => r.id === id) : undefined;
  const nextId = walk?.ids[at + 1];
  const total = walk?.ids.length ?? 0;

  const finish = (r: ReportSummary, outcome: WalkOutcome) => {
    if (outcome === 'later') later.add(r.id); else later.delete(r.id);
    setWalk((w) => w && withOutcome(w, r, outcome));
  };

  return (
    <main className="screen lesson undecided">
      <header className="lesson-top">
        <button className="icon-btn" onClick={goHistory} aria-label="Close and go to History"><Icon name="close" /></button>
        {pick && total > 1 && (
          <div className="lesson-progress" role="progressbar" aria-label="Picks in this round" aria-valuemin={1} aria-valuemax={total}
            aria-valuenow={at + 1} aria-valuetext={`Pick ${at + 1} of ${total}: ${pick.ticker}`}>
            {walk!.ids.map((x, i) => <span key={x} className={i <= at ? 'on' : undefined} />)}
          </div>
        )}
        {/* Not one of the four calls, so it sits apart from them. */}
        {pick && <button className="btn ghost undecided-later" onClick={() => finish(pick, 'later')} aria-label="Leave it for later">Later</button>}
      </header>

      {!reports && error && <div className="lesson-page"><LoadError what="your picks" error={error} onRetry={reload} safe="All your research and choices are safe" /></div>}
      {!walk && !error && <div className="lesson-page"><Loading /></div>}

      {walk && pick && (
        <PickStep key={pick.id} pick={pick} index={at} total={total} headingRef={headingRef}
          onDone={(o) => finish(pick, o)} />
      )}
      {nextId && <Preload key={nextId} id={nextId} />}

      {walk && !pick && reports && (
        <Done done={walk.done} waiting={waitingPicks(reports.map((r) => settled(r, walk.done))).length} headingRef={headingRef}
          onAgain={() => setWalk(startWalk(reports.map((r) => settled(r, walk.done)), later))} />
      )}
    </main>
  );
}

/** Your calls from this round count at once, even while the list is still refreshing. */
function settled(r: ReportSummary, done: WalkEntry[]): ReportSummary {
  const o = done.find((d) => d.id === r.id)?.outcome;
  return o && o !== 'later' && r.status === 'new' ? { ...r, status: o } : r;
}

/** Loads the next pick's research while you read this one. */
function Preload({ id }: { id: string }) {
  useResource<Report>(`report:${id}`, () => api.report(id));
  return null;
}

function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading your picks">
      <div className="skeleton" style={{ height: 76 }} />
      <div className="skeleton" style={{ height: 110 }} />
      <div className="skeleton" style={{ height: 160 }} />
    </div>
  );
}

function PickStep({ pick, index, total, headingRef, onDone }: {
  pick: ReportSummary; index: number; total: number; headingRef: React.RefObject<HTMLHeadingElement | null>;
  onDone: (o: WalkOutcome) => void;
}) {
  const { data: report, error, loading, reload } = useResource<Report>(`report:${pick.id}`, () => api.report(pick.id));
  const [call, setCall] = useState<SoftCall | null>(null);
  const [full, setFull] = useState<FullCall | null>(null);
  const toast = useToast();
  const points = report && balancedPoints(report, 1);
  const win = points?.reasons[0];
  const risk = points?.risks[0];

  const confirm = async (c: SoftCall, note: string) => {
    try {
      await api.decide(pick.id, { action: c, note: note || undefined });
    } catch (e) {
      toast((e as Error).message); // the sheet stays open with what you wrote
      return;
    }
    invalidate('today', 'reports', `report:${pick.id}`);
    setCall(null);
    onDone(c === 'pass' ? 'passed' : 'watchlist');
  };

  return (
    <>
      <div className="lesson-page">
        <div className="undecided-head">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="eyebrow lesson-eyebrow">{total > 1 ? `Your call · ${index + 1} of ${total}` : 'Your call'}</div>
            <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{pick.name}</h1>
            <p className="faint undecided-when">{pick.ticker} · researched {researched(report ?? pick)}</p>
          </div>
          {report ? <FitButton report={report} /> : <ScoreRing score={pick.fitScore} />}
        </div>

        <p className="undecided-what">{report?.whatTheyDo ?? pick.oneLiner}</p>

        {loading && <div className="skeleton" style={{ height: 190 }} />}
        {win && risk && (
          <dl className="undecided-points">
            <div className="is-win"><dt><Icon name="up" size={16} /> Why it could win</dt><dd>{win}</dd></div>
            <div className="is-risk"><dt><Icon name="down" size={16} /> What could go wrong</dt><dd>{risk}</dd></div>
          </dl>
        )}
        {!loading && !(win && risk) && (
          <p className="muted undecided-thin" role="status">
            {error ? 'The research couldn’t load. You need it to add this one or dig deeper, but you can still pass, watch it or leave it for later.' : 'This research doesn’t list both sides. Read the full report before you decide.'}
          </p>
        )}
        {error && !report && error.name !== 'NotFoundError' && <Retry error={error} onRetry={reload} />}
        {report && <BuyHeadsUp report={report} />}

        <a className="sell-link" href={href({ name: 'report', id: pick.id })} onClick={openedReport}>
          <span className="tip-entry-icon" aria-hidden="true"><Icon name="book" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}><b>Read the full report</b><span className="faint">The numbers, the risks and the story. Back returns here.</span></span>
          <Icon name="chevron" size={16} />
        </a>
      </div>

      <footer className="lesson-foot">
        <div className="undecided-calls" role="group" aria-label={`Your call on ${pick.ticker}`}>
          <button className="btn" disabled={!report} onClick={() => setFull('add')}><Icon name="plus" size={18} /> Add to my 10</button>
          <button className="btn" disabled={!report} onClick={() => setFull('dig')}><Icon name="search" size={18} /> Dig deeper</button>
          <button className="btn" onClick={() => setCall('watchlist')}><Icon name="bell" size={18} /> Watchlist</button>
          <button className="btn" onClick={() => setCall('pass')}><Icon name="x" size={18} /> Pass</button>
        </div>
      </footer>
      {report && <FullCalls report={report} open={full} last={index + 1 === total} onClose={() => setFull(null)} onDone={onDone} />}
      <CallSheet report={pick} call={call} effect={call ? EFFECT[call] : ''} onClose={() => setCall(null)} onConfirm={confirm} />
    </>
  );
}

/** Says it's trying, so a second failure doesn't look like a dead button. */
function Retry({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [trying, setTrying] = useState(false);
  useEffect(() => setTrying(false), [error]);
  return <button className="btn undecided-retry" aria-disabled={trying} onClick={() => { setTrying(true); onRetry(); }}>{trying ? 'Trying…' : 'Try again'}</button>;
}

type FullCall = 'add' | 'dig';

/** The two calls that need the whole research: the same sheets as on the report. Finishing either moves the round on. */
function FullCalls({ report, open, last, onClose, onDone }: {
  report: Report; open: FullCall | null; last: boolean; onClose: () => void; onDone: (o: WalkOutcome) => void;
}) {
  const others = useOtherDigs(report.id);
  // The round moving on is the confirmation, like Pass and Watchlist: a toast would cover the next pick's buttons.
  const ask = useAskClaude(report, { quiet: true });
  return (
    <>
      <DecideSheet report={report} open={open === 'add'} onClose={onClose} onAdded={() => onDone('added')} doneLabel={last ? 'Done' : 'Next pick'} />
      <DigSheet report={report} others={others} open={open === 'dig'} onClose={onClose}
        onConfirm={async (question) => { if (await ask(question)) { onClose(); onDone('researching'); } }} />
    </>
  );
}

/** "Dec 4 · latest deep dive Dec 20": old research is fine to decide on, as long as you can see it's old. */
function researched(r: Pick<ReportSummary, 'createdAt'> | Report): string {
  const day = (iso: string) => { const d = relativeDay(iso); return d === 'Today' || d === 'Yesterday' ? d.toLowerCase() : d; };
  const dive = 'chapters' in r && r.chapters.length > 1 ? r.chapters[r.chapters.length - 1]!.date : null;
  return `${day(r.createdAt)}${dive ? ` · latest deep dive ${day(`${dive}T12:00:00`)}` : ''}`;
}

const CHIP: Record<WalkOutcome, string> = { added: 'good', watchlist: '', passed: '', researching: 'ok', later: 'ok' };

function Done({ done, waiting, headingRef, onAgain }: { done: WalkEntry[]; waiting: number; headingRef: React.RefObject<HTMLHeadingElement | null>; onAgain: () => void }) {
  const s = done.length ? walkSummary(done, waiting) : { title: 'Nothing waiting on you', body: 'You’ve made a call on every earlier pick. Today’s pick is on Today.' };
  // Everything still waiting was just left for later: don't push the same picks again.
  const more = waiting > done.filter((d) => d.outcome === 'later').length;
  return (
    <>
      <div className="lesson-page">
        <div className="lesson-done-icon" aria-hidden="true"><Icon name="check" size={28} /></div>
        <h1 ref={headingRef} tabIndex={-1} className="lesson-title">{s.title}</h1>
        <p className="muted plan-lead">{s.body}</p>
        {done.length > 0 && (
          <ul className="lookback-list" aria-label="Your calls in this round">
            {done.map((d) => (
              <li key={d.id}>
                <a className="lookback-file" href={href({ name: 'report', id: d.id })} onClick={openedReport}>
                  <span className="avatar">{d.ticker.slice(0, 4)}</span>
                  <span style={{ flex: 1, minWidth: 0 }}><b>{d.name}</b><span className="faint">{d.ticker}</span></span>
                  <span className={`chip ${CHIP[d.outcome]}`}>{OUTCOME_LABEL[d.outcome]}</span>
                  <Icon name="chevron" size={16} />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <footer className="lesson-foot">
        <div className="lesson-actions">
          {more
            ? <><a className="btn block" {...leaveLink({ name: 'history' })}>Done for now</a><button className="btn block primary" onClick={onAgain}>Keep going</button></>
            : <a className="btn block primary" {...leaveLink({ name: 'history' })}>Done</a>}
        </div>
      </footer>
    </>
  );
}
