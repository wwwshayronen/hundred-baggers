import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DEFAULT_RESEARCH_SETTINGS, MARKET_OPTIONS, SECTOR_OPTIONS, type ResearchSettings } from '@hb/shared';
import { api, invalidate, onAccountChange, useResource } from '../../api/index.ts';
import { FILTER_EXPLAINERS, hintFor, type FilterKey } from '../../lib/filterHelp.ts';
import { money } from '../../lib/format.ts';
import { FILTER_KEYS, filterValue, huntCheck, huntSentence, sameFilters } from '../../lib/huntCheck.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { HuntCheckSheet, HuntStrictness } from './HuntStrictness.tsx';

/** Unsaved changes outlive the screen: open a company from the list, come back, and they're still here. */
let kept: ResearchSettings | null = null;
onAccountChange(() => { kept = null; });

const CAPS = [300e6, 500e6, 1e9, 2e9, 5e9];

/**
 * Your own research filters — Claude picks tomorrow's stock for you with these. What they add up to comes first;
 * each filter is one row that opens its control, so the sum stays on screen while you change a part.
 */
export function ResearchFilters() {
  const { data: loaded, error, reload } = useResource('settings', api.settings);
  // What you just saved counts right away; the account's own copy takes over as soon as it's read again.
  const [justSaved, setJustSaved] = useState<ResearchSettings | null>(null);
  useEffect(() => setJustSaved(null), [loaded]);
  const saved = justSaved ?? loaded;
  const { data: reports } = useResource('reports', api.reports);
  // Only your unsaved changes live here, so a background refresh never wipes them.
  const [draft, setDraftState] = useState<ResearchSettings | null>(kept);
  const setDraft = (d: ResearchSettings | null) => { kept = d; setDraftState(d); };
  const [open, setOpen] = useState<FilterKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<FilterKey | null>(null);
  const [showList, setShowList] = useState(false);
  const toast = useToast();

  const s = draft ?? saved;
  const check = useMemo(() => (s && reports ? huntCheck(s, reports) : null), [s, reports]);
  const before = useMemo(() => (saved && reports ? huntCheck(saved, reports) : null), [saved, reports]);

  if (!s && error) return <LoadError what="your filters" error={error} onRetry={reload} safe="Your saved filters still apply" />;
  if (!s || !saved) return <div className="skeleton" style={{ height: 380 }} />;
  const dirty = !sameFilters(s, saved);

  const change = (part: Partial<ResearchSettings>) => setDraft({ ...s, ...part });
  const toggle = (key: 'markets' | 'avoidSectors', options: string[], v: string) => {
    const on = s[key].includes(v) ? s[key].filter((x) => x !== v) : [...s[key], v];
    change({ [key]: options.filter((o) => on.includes(o)) });
  };
  const show = (k: FilterKey) => {
    setOpen(k);
    requestAnimationFrame(() => {
      const row = document.getElementById(`filter-${k}`);
      row?.querySelector<HTMLElement>('.filter-toggle')?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest' });
    });
  };

  const save = async () => {
    setBusy(true);
    try {
      await api.saveSettings(s);
      setJustSaved(s);
      setDraft(null);
      setOpen(null);
      // Which picks count as yours depends on your filters, so the lists read them again.
      invalidate('settings', 'reports');
      toast('Saved. Claude uses them from the next morning’s research');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const controls: Record<FilterKey, ReactNode> = {
    maxMarketCapUsd: (
      <Chips label="Biggest company size">
        {CAPS.map((c) => (
          <button key={c} className="chip select" aria-pressed={s.maxMarketCapUsd === c} onClick={() => change({ maxMarketCapUsd: c })}>{money(c).replace('.0', '')}</button>
        ))}
      </Chips>
    ),
    minRoicPct: (
      <Slider id="roic" k="minRoicPct" max={40} value={s.minRoicPct} text={filterValue('minRoicPct', s)} onChange={(v) => change({ minRoicPct: v })} />
    ),
    minInsiderPct: (
      <Slider id="insider" k="minInsiderPct" max={50} value={s.minInsiderPct} text={filterValue('minInsiderPct', s)} onChange={(v) => change({ minInsiderPct: v })} />
    ),
    markets: (
      <Chips label="Markets">
        {MARKET_OPTIONS.map((m) => <button key={m} className="chip select" aria-pressed={s.markets.includes(m)} onClick={() => toggle('markets', MARKET_OPTIONS, m)}>{m}</button>)}
      </Chips>
    ),
    avoidSectors: (
      <Chips label="Skip these sectors">
        {SECTOR_OPTIONS.map((m) => <button key={m} className="chip select" aria-pressed={s.avoidSectors.includes(m)} onClick={() => toggle('avoidSectors', SECTOR_OPTIONS, m)}>{m}</button>)}
      </Chips>
    ),
  };

  return (
    <section className="card stack hunt" style={{ gap: 14 }}>
      <div>
        <h2 className="title-m">What Claude hunts for you</h2>
        <p className="hunt-sentence">{huntSentence(s)}</p>
      </div>

      {check && <HuntStrictness check={check} markets={s.markets} onFilter={show} onList={() => setShowList(true)} />}

      <div className="filter-rows">
        {FILTER_KEYS.map((k) => (
          <FilterRow key={k} k={k} s={s} open={open === k} changed={filterValue(k, s) !== filterValue(k, saved)}
            onToggle={() => setOpen(open === k ? null : k)} onInfo={() => setInfo(k)}>
            {controls[k]}
          </FilterRow>
        ))}
      </div>

      {!sameFilters(s, DEFAULT_RESEARCH_SETTINGS) && (
        <button className="btn ghost" onClick={() => setDraft({ ...DEFAULT_RESEARCH_SETTINGS })}>Go back to the standard filters</button>
      )}

      {dirty && <SaveBar count={check && check.strictness !== 'unknown' ? { now: check.fit.length, total: check.total, before: before?.fit.length } : null}
        blocked={!s.markets.length} busy={busy} onUndo={() => setDraft(null)} onSave={save} />}
      <FilterSheet k={info} onClose={() => setInfo(null)} />
      <HuntCheckSheet open={showList} check={check} onClose={() => setShowList(false)} />
    </section>
  );
}

function Chips({ label, children }: { label: string; children: ReactNode }) {
  return <div className="row" role="group" aria-label={label} style={{ flexWrap: 'wrap', gap: 8 }}>{children}</div>;
}

function Slider({ id, k, max, value, text, onChange }: { id: string; k: FilterKey; max: number; value: number; text: string; onChange: (v: number) => void }) {
  return (
    <input id={id} type="range" min={0} max={max} step={1} value={value} aria-label={FILTER_EXPLAINERS[k].title} aria-valuetext={text}
      aria-describedby={`hint-${k}`} onChange={(e) => onChange(Number(e.target.value))} />
  );
}

/** One filter: a row with its current choice; open, its control and what that choice means. */
function FilterRow({ k, s, open, changed, onToggle, onInfo, children }: {
  k: FilterKey; s: ResearchSettings; open: boolean; changed: boolean; onToggle: () => void; onInfo: () => void; children: ReactNode;
}) {
  const id = useId();
  const hint = hintFor(k, s);
  const title = FILTER_EXPLAINERS[k].title;
  return (
    <div id={`filter-${k}`} className={`filter-row${open ? ' open' : ''}`}>
      <div className="filter-head">
        <button className="filter-toggle" aria-expanded={open} aria-controls={`${id}-body`} aria-labelledby={`${id}-name ${id}-value`} onClick={onToggle} />
        <span className="filter-text">
          <span id={`${id}-name`} className="filter-label">{title}</span>
          <b id={`${id}-value`} className={`filter-value num${changed ? ' changed' : ''}`}>{filterValue(k, s)}</b>
        </span>
        <button className="info-btn" onClick={onInfo} aria-label={`What does “${title}” mean?`}><Icon name="info" size={18} /></button>
        <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
      </div>
      <div id={`${id}-body`} className="filter-body" hidden={!open}>
        {children}
        <p id={`hint-${k}`} className={`filter-hint ${hint.tone}`} aria-live="polite">{hint.text}</p>
      </div>
    </div>
  );
}

/** Unsaved changes: what they do and Save, always within reach. */
function SaveBar({ count, blocked, busy, onUndo, onSave }: {
  count: { now: number; total: number; before?: number } | null; blocked: boolean; busy: boolean; onUndo: () => void; onSave: () => void;
}) {
  return createPortal(
    <section className="save-bar" aria-label="Unsaved filter changes">
      <p aria-live="polite">
        <b>{blocked ? 'Pick at least one market' : count ? `${count.now} of ${count.total} fit` : 'Not saved yet'}</b>
        <span>{blocked ? 'Claude needs somewhere to look' : count?.before != null && count.before !== count.now ? `${count.before} with your saved filters` : count ? 'Not saved yet' : 'Your old filters still apply'}</span>
      </p>
      <button className="btn ghost" onClick={onUndo} disabled={busy}>Undo</button>
      <button className="btn primary" onClick={onSave} disabled={busy || blocked}>{busy ? 'Saving…' : 'Save'}</button>
    </section>,
    document.body,
  );
}

function FilterSheet({ k, onClose }: { k: FilterKey | null; onClose: () => void }) {
  const e = k ? FILTER_EXPLAINERS[k] : null;
  return (
    <Sheet open={!!e} onClose={onClose} title={e?.title ?? ''}>
      {e && (
        <div className="stack" style={{ gap: 14 }}>
          {e.term && <div className="faint" style={{ fontSize: 12, marginTop: -8 }}>Pros call it: {e.term}</div>}
          <div><div className="title-m">What it means</div><p className="body">{e.what}</p></div>
          <div><div className="title-m">What good looks like</div><p className="body">{e.good}</p></div>
          <div><div className="title-m">Why it matters for a 100-bagger</div><p className="body">{e.why}</p></div>
          <div className="card tight" style={{ background: 'var(--accent-soft)', borderColor: 'transparent' }}>
            <div className="eyebrow" style={{ color: 'var(--accent)', marginBottom: 4 }}>Moving this filter</div>
            <p style={{ fontSize: 14 }}>{e.tradeOff}</p>
          </div>
        </div>
      )}
    </Sheet>
  );
}
