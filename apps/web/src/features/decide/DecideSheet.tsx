import { useEffect, useMemo, useRef, useState } from 'react';
import { PORTFOLIO_SIZE, type Report } from '@hb/shared';
import { api, invalidate, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { ThesisField } from './ThesisField.tsx';
import { PreBuyCheck } from './PreBuyCheck.tsx';
import { BuyGuide, HowToBuy } from './HowToBuy.tsx';
import { href } from '../../app/router.ts';
import { AddPlanLine } from '../plan/PlanNotes.tsx';
import { FutureNotes } from '../lookback/FutureNotes.tsx';
import { OpinionReminder } from '../share/SecondOpinions.tsx';
import { addDraftKey, readAddDraft, type AddDraft } from '../../lib/preBuy.ts';
import { OwnedBefore } from './OwnedBefore.tsx';
import { SwapOut } from './SwapOut.tsx';
import { pastSales } from '../../lib/sellCheck.ts';
import { SWAP_MOVED, weakestFirst, type SwapReason } from '../../lib/swap.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useToast } from '../../ui/Toast.tsx';

const NO_HOLDINGS: PortfolioItem[] = [];

function loadDraft(reportId: string): AddDraft {
  try { return readAddDraft(sessionStorage.getItem(addDraftKey(reportId))); } catch { return readAddDraft(null); }
}
function keepDraft(reportId: string, d: AddDraft | null) {
  try {
    if (d) sessionStorage.setItem(addDraftKey(reportId), JSON.stringify({ ...d, at: Date.now() }));
    else sessionStorage.removeItem(addDraftKey(reportId));
  } catch { /* storage off: it still works, it just won't be remembered */ }
}

/**
 * "Add to portfolio": empty slot, or swap out the weakest holding. Adding only writes it down here, so the sheet then
 * turns into what's left to do: buying it at your own broker.
 */
export function DecideSheet({ report, open, onClose, onAdded, doneLabel = 'Done', replacing }: {
  report: Report; open: boolean; onClose: () => void;
  /** Opens on swapping out this holding (its reportId); another can still be chosen. */
  replacing?: string;
  /** It was added, and you've left the last step (how to buy it). */
  onAdded?: () => void;
  /** What leaving the last step does, when that's more than closing the sheet. */
  doneLabel?: string;
}) {
  const { data: loaded, error, reload } = useResource('portfolio', api.portfolio);
  const holdings = loaded ?? NO_HOLDINGS;
  const full = holdings.length >= PORTFOLIO_SIZE;
  const [mode, setMode] = useState<'slot' | 'replace'>(full || replacing ? 'replace' : 'slot');
  const byWeakest = useMemo(() => weakestFirst(holdings), [holdings]);
  const [picked, setPicked] = useState<string | null>(replacing ?? null);
  const [reason, setReason] = useState<SwapReason | null>(null);
  // Leaving to read a risk or a word shouldn't cost you your answers: they wait here until it's added.
  const [draft, setDraft] = useState<AddDraft>(() => loadDraft(report.id));
  const { answers, note } = draft;
  const change = (d: Partial<AddDraft>) => { const next = { ...draft, ...d }; setDraft(next); keepDraft(report.id, next); };
  const [busy, setBusy] = useState(false);
  const back = pastSales(report).length > 0;
  /** Saved: the sheet's new title, and what a swap put out. */
  const [done, setDone] = useState<{ title: string; out: string | null } | null>(null);
  // The screens behind reload once you've left the steps. Doing it earlier would take this sheet away with the old buttons.
  const stale = useRef<string[]>([]);
  const refresh = () => { if (stale.current.length) invalidate(...stale.current.splice(0)); };
  useEffect(() => refresh, []);
  const close = () => { onClose(); setDone(null); setDraft(readAddDraft(null)); refresh(); onAdded?.(); };
  const toast = useToast();
  const effectiveMode = full ? 'replace' : mode;
  const targetHolding = byWeakest.find((h) => h.reportId === picked) ?? byWeakest[0];
  const swapping = effectiveMode === 'replace' ? targetHolding : undefined;

  const confirm = async () => {
    setBusy(true);
    try {
      await api.decide(report.id, { action: 'add', note: note.trim(), before: answers, replace: swapping && { slot: swapping.slot, reportId: swapping.reportId, reason: reason ?? undefined } });
      keepDraft(report.id, null);
      stale.current = ['today', 'portfolio', 'reports', `report:${report.id}`, ...(swapping ? [`report:${swapping.reportId}`] : [])];
      setDone({
        title: swapping ? `${report.ticker} took ${swapping.ticker}’s place in your 10` : back ? `${report.ticker} is back in your 10` : `${report.ticker} is in your 10`,
        out: swapping?.ticker ?? null,
      });
    } catch (e) {
      toast((e as Error).message);
      if ((e as Error).message === SWAP_MOVED) { setPicked(null); setReason(null); invalidate('portfolio'); }
    } finally {
      setBusy(false);
    }
  };

  if (done) return (
    <Sheet key="done" open={open} onClose={close} title={done.title}>
      <div className="stack" style={{ gap: 16 }}>
        <p className="bought-next">
          <b>Now it’s up to you to buy it.</b> This app only keeps track. {done.out
            ? `If you haven’t yet, sell ${done.out} and buy ${report.ticker} at your own broker:`
            : 'If you haven’t bought it yet, this is how, at your own broker:'}
        </p>
        <BuyGuide report={report} />
        <div className="dig-footer row">
          <a className="btn ghost" style={{ flex: 1 }} href={href({ name: 'portfolio' })} onClick={close}>See my 10</a>
          <button className="btn primary" style={{ flex: 1 }} onClick={close}>{doneLabel}</button>
        </div>
      </div>
    </Sheet>
  );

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
        {!full && holdings.length > 0 && (
          <Segmented label="How to add" value={mode} onChange={setMode} options={[
            { value: 'slot', label: `Empty slot (${PORTFOLIO_SIZE - holdings.length} left)` },
            { value: 'replace', label: 'Replace a stock' },
          ]} />
        )}

        {swapping && (
          <SwapOut report={report} holdings={byWeakest} out={swapping} full={full} reason={reason} onReason={setReason}
            onPick={(id) => { if (id !== swapping.reportId) setReason(null); setPicked(id); }} onClose={onClose} />
        )}

        <OwnedBefore report={report} />

        <OpinionReminder reportId={report.id} buying />

        <PreBuyCheck report={report} answers={answers} onAnswer={(id, a) => change({ answers: { ...answers, [id]: a } })} onLeave={onClose} />

        <FutureNotes moment="buy" about={report.id} ticker={report.ticker} />

        <ThesisField id="why-note" label={back ? 'Why I’m buying it back — what’s different now?' : 'Why I’m buying (you’ll thank yourself in 5 years)'} report={report} value={note} onChange={(v) => change({ note: v })} />

        <HowToBuy report={report} />

        <AddPlanLine ticker={report.ticker} owned={holdings.length} replacing={swapping?.ticker ?? null} />

        <div className="dig-footer">
          <button className="btn primary block" onClick={confirm} disabled={busy}>
            <Icon name={swapping ? 'swap' : 'plus'} />
            {swapping ? `Swap ${swapping.ticker} for ${report.ticker}` : 'Add to my 10'}
          </button>
          <p className="faint" style={{ fontSize: 12, margin: '8px 0 0', textAlign: 'center' }}>This only keeps track. The app never buys or sells.</p>
        </div>
      </div>
    </Sheet>
  );
}
