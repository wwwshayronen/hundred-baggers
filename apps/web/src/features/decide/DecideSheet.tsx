import { useMemo, useState } from 'react';
import { PORTFOLIO_SIZE, type Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { ThesisField } from './ThesisField.tsx';
import { PreBuyCheck } from './PreBuyCheck.tsx';
import { HowToBuy } from './HowToBuy.tsx';
import { AddPlanLine } from '../plan/PlanNotes.tsx';
import { FutureNotes } from '../lookback/FutureNotes.tsx';
import { OpinionReminder } from '../share/SecondOpinions.tsx';
import type { PreBuyId } from '../../lib/preBuy.ts';
import { navigate } from '../../app/router.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';

const NO_HOLDINGS: PortfolioItem[] = [];

/** "Add to portfolio": empty slot, or swap out the weakest holding. */
export function DecideSheet({ report, open, onClose }: { report: Report; open: boolean; onClose: () => void }) {
  const { data: loaded, error, reload } = useResource('portfolio', api.portfolio);
  const holdings = loaded ?? NO_HOLDINGS;
  const full = holdings.length >= PORTFOLIO_SIZE;
  const [mode, setMode] = useState<'slot' | 'replace'>(full ? 'replace' : 'slot');
  const byWeakest = useMemo(() => [...holdings].sort((a, b) => (a.fitScore ?? 0) - (b.fitScore ?? 0)), [holdings]);
  const [replace, setReplace] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [ticked, setTicked] = useState<Set<PreBuyId>>(() => new Set());
  const toggle = (id: PreBuyId) => setTicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toast = useToast();
  const effectiveMode = full ? 'replace' : mode;
  const target = replace ?? byWeakest[0]?.slot ?? null;
  const targetHolding = holdings.find((h) => h.slot === target);

  const confirm = async () => {
    setBusy(true);
    try {
      await api.decide(report.id, { action: 'add', note, replaceSlot: effectiveMode === 'replace' ? target ?? undefined : undefined });
      invalidate('today', 'portfolio', 'reports', `report:${report.id}`);
      toast(`${report.ticker} added to your 10`);
      onClose();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Which slots are free isn't known yet, so don't offer any.
  if (!loaded) return (
    <Sheet open={open} onClose={onClose} title={`Add ${report.ticker}`}>
      {error
        ? <LoadError what="your 10" error={error} onRetry={reload} safe={`Nothing was changed. We need your 10 to find a free slot for ${report.ticker}`} />
        : <div className="skeleton" style={{ height: 320 }} />}
    </Sheet>
  );

  return (
    <Sheet open={open} onClose={onClose} title={`Add ${report.ticker}`}>
      <div className="stack" style={{ gap: 16 }}>
        {!full && (
          <Segmented label="How to add" value={mode} onChange={setMode} options={[
            { value: 'slot', label: `Empty slot (${PORTFOLIO_SIZE - holdings.length} left)` },
            { value: 'replace', label: 'Replace a stock' },
          ]} />
        )}

        {effectiveMode === 'replace' && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="muted" style={{ fontSize: 13 }}>
              {full ? 'Your 10 slots are full. ' : ''}Suggested: swap out the holding with the weakest 100× fit.
            </p>
            {targetHolding && (
              <button className="btn ghost block" onClick={() => { onClose(); navigate({ name: 'compare', a: report.id, b: targetHolding.reportId }); }}>
                <Icon name="swap" size={18} /> Compare {report.ticker} vs {targetHolding.ticker} side by side
              </button>
            )}
            {byWeakest.map((h, i) => (
              <button key={h.slot} className="metric" onClick={() => setReplace(h.slot)}
                style={{ minHeight: 0, flexDirection: 'row', alignItems: 'center', borderColor: target === h.slot ? 'var(--accent)' : undefined }}
                aria-pressed={target === h.slot}>
                <span className="avatar" style={{ width: 36, height: 36 }}>{h.ticker.slice(0, 4)}</span>
                <span style={{ flex: 1 }}>
                  <b>{h.ticker}</b> <span className="muted">· {h.name}</span>
                  {i === 0 && <span className="chip ok" style={{ marginLeft: 6 }}>Weakest</span>}
                </span>
                <span className="num muted">{h.fitScore?.toFixed(1) ?? '—'} → <b className="good">{report.fitScore.toFixed(1)}</b></span>
              </button>
            ))}
          </div>
        )}

        <OpinionReminder reportId={report.id} buying />

        <PreBuyCheck report={report} ticked={ticked} onToggle={toggle} />

        <FutureNotes moment="buy" about={report.id} ticker={report.ticker} />

        <ThesisField id="why-note" label="Why I’m buying (you’ll thank yourself in 5 years)" report={report} value={note} onChange={setNote} />

        <HowToBuy report={report} />

        <AddPlanLine ticker={report.ticker} owned={holdings.length} replacing={effectiveMode === 'replace' ? targetHolding?.ticker ?? null : null} />

        <button className="btn primary block" onClick={confirm} disabled={busy}>
          <Icon name={effectiveMode === 'replace' ? 'swap' : 'plus'} />
          {effectiveMode === 'replace' ? 'Confirm swap' : 'Add to my 10'}
        </button>
        <p className="faint" style={{ fontSize: 12, textAlign: 'center' }}>The app tracks your choices — it never buys or sells anything.</p>
      </div>
    </Sheet>
  );
}
