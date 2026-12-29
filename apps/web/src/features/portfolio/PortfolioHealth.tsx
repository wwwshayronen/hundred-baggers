import { useMemo } from 'react';
import { api, useResource } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { checkVisit, visitRow } from '../../lib/checkVisit.ts';
import { cleanLookBack, holdingsLookRow, pastCalls } from '../../lib/lookBack.ts';
import { portfolioHealth, splitHealth, type HealthRow } from '../../lib/portfolioHealth.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';

const ICON: Record<HealthRow['id'], IconName> = { spread: 'layers', reasons: 'question', story: 'calendar', weakest: 'shield', room: 'plus', lookback: 'calendar' };
const TONE_LABEL = { good: 'Looks good', ok: 'Good to know', bad: 'Worth knowing' } as const;

/**
 * "How your 10 look" on My 10: one check-up for every stock that needs something, then what's true of the whole
 * group (nothing to do about it today), then what's fine, folded.
 */
export function PortfolioHealth({ items }: { items: PortfolioItem[] }) {
  // A look-back log that can't load counts as empty, as everywhere.
  const { data: raw, error } = useResource('lookback', api.lookBack);
  const log = useMemo(() => (raw !== undefined || error ? cleanLookBack(raw ?? null) : null), [raw, error]);
  if (!items.length || !log) return null;

  const stocks = checkVisit(items, log);
  const visit = visitRow(stocks);
  const lookRow = holdingsLookRow(pastCalls([], items), log);
  const rows: HealthRow[] = [...portfolioHealth(items, stocks.map((s) => s.slot)), ...(lookRow ? [{ id: 'lookback' as const, ...lookRow }] : [])];
  const { look: know, fine } = splitHealth(rows);

  const row = (r: HealthRow) => (
    <li key={r.id} className="check">
      <span className={`check-icon tone-${r.tone}`} role="img" aria-label={TONE_LABEL[r.tone]}>
        <Icon name={r.tone === 'good' ? 'check' : ICON[r.id]} size={15} strokeWidth={2.2} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b className="health-title">{r.title}</b>
        <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{r.body}</p>
      </div>
    </li>
  );

  return (
    <section className="card" aria-labelledby="health-head">
      <div className="spread">
        <h2 id="health-head" className="title-m">How your 10 look</h2>
        <span className={`health-badge ${visit ? 'ok' : 'good'}`}>{visit ? `${stocks.length} to check` : 'Nothing to do'}</span>
      </div>
      {visit && (
        <div className="health-visit">
          <b className="health-title">{visit.title}</b>
          <p className="muted">{visit.body}</p>
          <a className="btn primary block" href={href({ name: 'checkup' })}>{visit.action}</a>
          <p className="faint health-visit-meta">{visit.meta}</p>
        </div>
      )}
      {know.length > 0 && <ul className="health-list" aria-label="Good to know about the group">{know.map(row)}</ul>}
      {/* What's fine stays one line: it needs nothing from you. */}
      {fine.length > 0 && (visit || know.length > 0
        ? (
          <details className="section-charts health-fine">
            <summary>
              <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
              {fine.length === 1 ? `Looks good: ${fine[0]!.title}` : `${fine.length} things look good`}
            </summary>
            <ul className="health-list">{fine.map(row)}</ul>
          </details>
        )
        : <ul className="health-list">{fine.map(row)}</ul>)}
    </section>
  );
}
