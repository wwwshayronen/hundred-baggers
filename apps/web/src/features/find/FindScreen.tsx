import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReportStatus } from '@hb/shared';
import { api, useDemo, useResource } from '../../api/index.ts';
import type { ReportSummary } from '../../api/types.ts';
import { href, navigate } from '../../app/router.ts';
import { fitBand } from '../../lib/history.ts';
import {
  MARK_LEGEND, TRAITS, TRAIT_GROUPS, TRAIT_PRESETS, findByTraits, presetCount, resultHeadline, rowSentence, traitById, traitCounts,
  type TraitId, type TraitRow,
} from '../../lib/findTraits.ts';
import { lookForLine, sameTraits, saveLookFor, useLookFor } from '../../lib/lookFor.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { TraitMark, TraitMarks } from './TraitMarks.tsx';

const goBack = () => (history.length > 1 ? history.back() : navigate({ name: 'history' }));
const factsOf = (r: ReportSummary) => r.facts;

const STATUS: Partial<Record<ReportStatus, string>> = { added: 'In your 10', watchlist: 'Watchlist', passed: 'Passed', researching: 'Researching' };

/** "Find by what matters to you" (#/find/<traits>) — pick traits, see which researched companies have them. */
export function FindScreen({ traits: initial }: { traits?: TraitId[] }) {
  const { data, error, reload } = useResource('reports', api.reports);
  const [picked, setPicked] = useState<TraitId[]>(initial ?? []);
  const [help, setHelp] = useState(false);
  const mine = useLookFor().traits;
  const [justSaved, setJustSaved] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') goBack(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, []);
  // The "See the 2 companies" button only while the results are out of sight.
  const [resultsSeen, setResultsSeen] = useState(false);
  const hasData = !!data;
  useEffect(() => {
    const el = resultsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setResultsSeen(!!e?.isIntersecting), { rootMargin: '0px 0px -120px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasData]);

  // The picks live in the address (#/find/runway,highRoic), so Back from a report lands on the same list.
  // replaceState: no history entry per tap and no jump to the top.
  const setTraits = (next: TraitId[]) => {
    const ordered = TRAITS.filter((t) => next.includes(t.id)).map((t) => t.id);
    setPicked(ordered);
    setJustSaved(false);
    history.replaceState(history.state, '', href(ordered.length ? { name: 'find', traits: ordered } : { name: 'find' }));
  };
  const toggle = (id: TraitId) => setTraits(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  const withFacts = useMemo(() => (data ?? []).filter((r) => r.facts), [data]);
  const counts = useMemo(() => traitCounts(withFacts, factsOf), [withFacts]);
  const result = useMemo(() => findByTraits(withFacts, picked, factsOf), [withFacts, picked]);

  // Show what was found, without a glide for people who prefer less motion.
  const scrollToResults = () => requestAnimationFrame(() => {
    resultsRef.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    resultsRef.current?.querySelector<HTMLElement>('#find-results-title')?.focus({ preventScroll: true });
  });
  const usePreset = (traits: TraitId[]) => {
    setTraits(traits);
    scrollToResults();
  };

  return (
    <main className="screen lesson find">
      <header className="lesson-top">
        <button className="icon-btn" onClick={goBack} aria-label="Close"><Icon name="close" /></button>
        <span className="tips-top-title">History</span>
      </header>

      <div className="lesson-page">
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="lesson-title" style={{ marginTop: 0 }}>Find by what matters to you</h1>
          <p className="muted find-lead">
            Pick the traits you care about. See which companies Claude researched have them — read straight from each report.
          </p>
        </div>

        {!data && !error && <div className="stack" aria-busy="true" aria-label="Loading the research">
          <div className="skeleton" style={{ height: 44, width: '70%' }} />
          <div className="skeleton" style={{ height: 120 }} />
          <div className="skeleton" style={{ height: 180 }} />
        </div>}
        {!data && error && (
          <div className="tips-empty" role="alert">
            <h2 className="title-l">Couldn’t load the research</h2>
            <p className="muted">Check your connection and try again.</p>
            <button className="btn" onClick={reload}>Try again</button>
          </div>
        )}
        {data && withFacts.length === 0 && (
          <div className="tips-empty">
            <h2 className="title-l">Nothing to search yet</h2>
            <p className="muted">{data.length ? 'These reports were written before traits were kept. New research arrives at 9:00 each morning.' : 'Your first pick arrives at 9:00. Come back once Claude has researched a few companies.'}</p>
          </div>
        )}

        {data && withFacts.length > 0 && <>
          {picked.length === 0 && mine.length > 0 && (
            <section aria-labelledby="find-mine">
              <h2 id="find-mine" className="eyebrow find-group-title">Yours</h2>
              <MineButton traits={mine} count={findByTraits(withFacts, mine, factsOf).all.length} onPick={() => usePreset(mine)} />
            </section>
          )}

          {picked.length === 0 && (
            <section aria-labelledby="find-start">
              <h2 id="find-start" className="eyebrow find-group-title">Not sure where to start?</h2>
              <div className="find-presets">
                {TRAIT_PRESETS.map((p) => {
                  const c = presetCount(findByTraits(withFacts, p.traits, factsOf).all.length);
                  return (
                    <button key={p.id} className="find-preset" onClick={() => usePreset(p.traits)}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <b>{p.title}</b>
                        <span className="faint">{p.line}</span>
                      </span>
                      <span className={`find-preset-count num${c.text === 'None yet' ? ' is-none' : ''}`}><span className="sr-only">, {c.label}</span><span aria-hidden="true">{c.text}</span></span>
                      <Icon name="chevron" size={16} />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section aria-labelledby="find-traits" className="find-traits">
            <div className="find-traits-head">
              <h2 id="find-traits" className="title-m">{picked.length ? `What matters to you · ${picked.length}` : 'Or pick your own'}</h2>
              <button className="find-help-btn" onClick={() => setHelp(true)} aria-haspopup="dialog">
                <Icon name="info" size={16} /> What these mean
              </button>
            </div>
            {TRAIT_GROUPS.map((g) => (
              <div key={g.id} role="group" aria-labelledby={`find-g-${g.id}`} className="find-group">
                <h3 id={`find-g-${g.id}`} className="eyebrow find-group-title">{g.label}</h3>
                <div className="find-chips">
                  {TRAITS.filter((t) => t.group === g.id).map((t) => (
                    <button key={t.id} className="chip select find-chip" aria-pressed={picked.includes(t.id)} onClick={() => toggle(t.id)}>
                      {picked.includes(t.id) && <Icon name="check" size={14} />}
                      {t.label}
                      <span className="chip-count num"><span className="sr-only">, {counts[t.id]} {counts[t.id] === 1 ? 'company' : 'companies'}</span><span aria-hidden="true">{counts[t.id]}</span></span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <p className="sr-only" role="status">{picked.length ? resultHeadline(result, picked.length) : ''}</p>
          <section ref={resultsRef} className="find-results" aria-labelledby="find-results-title">
            {picked.length === 0 ? (
              <p className="muted find-hint" id="find-results-title">The number on each trait is how many of the {withFacts.length} companies have it. Rare ones narrow things down fast.</p>
            ) : <>
              <div className="find-results-head">
                <h2 id="find-results-title" className="title-l" tabIndex={-1}>{resultHeadline(result, picked.length)}</h2>
                <button className="btn small ghost" onClick={() => setTraits([])}>Clear</button>
              </div>
              <SaveBar picked={picked} mine={mine} justSaved={justSaved}
                onSave={() => { saveLookFor(picked); setJustSaved(true); }}
                onRemove={() => { saveLookFor([]); setJustSaved(false); }} />
              {result.all.length > 0 && <ul className="list find-list">{result.all.map((row) => <FindRow key={row.item.id} row={row} />)}</ul>}
              {result.all.length === 0 && picked.length === 1 && (
                <p className="muted">Try another trait — or check back: Claude researches a new company every morning.</p>
              )}
              {result.close.length > 0 && <>
                <h3 className="eyebrow find-group-title find-close-title">
                  {result.all.length ? 'Close — missing one' : 'Closest — each misses one'}
                </h3>
                <ul className="list find-list">{result.close.map((row) => <FindRow key={row.item.id} row={row} />)}</ul>
              </>}
              {result.all.length === 0 && result.close.length === 0 && picked.length > 1 && (
                <p className="muted">None comes close either. Try fewer traits.</p>
              )}
            </>}
          </section>

          <p className="sell-note">
            <Icon name="info" size={14} />
            <span>Traits come from Claude’s research and its deep dives — not live data. Having them makes a company worth a closer look, not a reason to buy on its own.</span>
          </p>
        </>}
      </div>

      {data && picked.length > 0 && !resultsSeen && (
        <footer className="lesson-foot find-foot">
          <button className="btn block primary" onClick={() => scrollToResults()}>
            {result.all.length
              ? `See the ${result.all.length === 1 ? 'company' : `${result.all.length} companies`}`
              : result.close.length ? `See the closest ${result.close.length === 1 ? 'one' : result.close.length}` : 'See what’s missing'}
          </button>
        </footer>
      )}

      <Sheet open={help} onClose={() => setHelp(false)} title="What these mean">
        <p className="muted" style={{ marginBottom: 12 }}>Each trait is read from the same report you can open — the 100-bagger checklist or the five questions.</p>
        <h3 className="eyebrow find-group-title">Reading the marks</h3>
        <ul className="find-legend">
          {MARK_LEGEND.map((m) => (
            <li key={m.has}>
              <span aria-hidden="true"><TraitMark has={m.has} label={m.word} /></span>
              <span className="sr-only">{m.word}: </span>
              <span>{m.line}</span>
            </li>
          ))}
        </ul>
        <h3 className="eyebrow find-group-title" style={{ marginTop: 18 }}>The traits</h3>
        <dl className="find-defs">
          {TRAITS.map((t) => (
            <div key={t.id}>
              <dt>{t.label}</dt>
              <dd>{t.why}<span className="faint">{t.from}.</span></dd>
            </div>
          ))}
        </dl>
      </Sheet>
    </main>
  );
}

const labels = (ids: readonly TraitId[]) => ids.map((id) => traitById(id)?.label ?? id);

/** "Yours" — what you look for, one tap back to its results. */
function MineButton({ traits, count, onPick }: { traits: TraitId[]; count: number; onPick: () => void }) {
  return (
    <button className="find-preset find-mine" onClick={onPick}>
      <span className="find-mine-icon" aria-hidden="true"><Icon name="check" size={16} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b>What you look for</b>
        <span className="faint">{lookForLine(labels(traits))}</span>
      </span>
      <span className={`find-preset-count num${count ? '' : ' is-none'}`}><span className="sr-only">, {presetCount(count).label}</span><span aria-hidden="true">{presetCount(count).text}</span></span>
      <Icon name="chevron" size={16} />
    </button>
  );
}

/**
 * Make these picks your yardstick: every report and Today's pick then say how the company matches.
 * Saved on purpose — trying a starting point or "Find more like this" never changes it.
 */
function SaveBar({ picked, mine, justSaved, onSave, onRemove }: {
  picked: TraitId[]; mine: TraitId[]; justSaved: boolean; onSave: () => void; onRemove: () => void;
}) {
  const demo = useDemo();
  const isMine = mine.length > 0 && sameTraits(picked, mine);
  const where = demo ? '' : ', on all your devices';
  return (
    <div className={`find-save${isMine ? ' is-mine' : ''}`}>
      {isMine ? <>
        <span className="find-save-icon" aria-hidden="true"><Icon name="check" size={16} /></span>
        <div className="find-save-text">
          <p id="find-save-text" style={{ margin: 0 }}>
            <b>{justSaved ? 'Saved as what you look for' : 'This is what you look for'}</b>
            <span className="muted">Every report and Today’s pick show how it matches{where}.</span>
          </p>
          <button className="find-save-undo" onClick={onRemove} aria-describedby="find-save-text">Stop using</button>
        </div>
      </> : <>
        <p className="find-save-text" id="find-save-text">
          <b>{mine.length ? 'Make these what you look for?' : 'Look for these on every report?'}</b>
          <span className="muted">{mine.length
            ? `Instead of ${lookForLine(labels(mine))}.`
            : 'Each report and Today’s pick will show how the company matches.'}</span>
        </p>
        <button className="btn small primary find-save-btn" onClick={onSave} aria-describedby="find-save-text">Save</button>
      </>}
    </div>
  );
}

function FindRow({ row }: { row: TraitRow<ReportSummary> }) {
  const r = row.item;
  const band = fitBand(r.fitScore);
  const status = r.sold && r.status !== 'added' ? 'Sold' : STATUS[r.status];
  return (
    <li>
      <a className="list-item history-item find-row" href={href({ name: 'report', id: r.id })} aria-describedby={`find-why-${r.id}`}>
        <span className="avatar">{r.ticker.slice(0, 4)}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="find-row-top">
            <b>{r.ticker}</b>
            {status && <span className="chip" style={{ padding: '2px 8px', fontSize: 11 }}>{status}</span>}
            <span className="find-fit" aria-label={`100× fit ${r.fitScore.toFixed(1)} out of 10, ${band.word.toLowerCase()}`}>
              <b className={`num ${band.tone}`}>{r.fitScore.toFixed(1)}</b> <span className="faint">{band.word}</span>
            </span>
          </span>
          <span className="history-name">{r.name}</span>
          <TraitMarks has={row.has} />
          <span className="sr-only" id={`find-why-${r.id}`}>{rowSentence(row)}</span>
        </span>
        <Icon name="chevron" size={16} />
      </a>
    </li>
  );
}
