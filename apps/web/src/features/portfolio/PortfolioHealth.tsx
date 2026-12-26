import type { PortfolioItem } from '../../api/types.ts';
import { portfolioHealth, splitHealth, type HealthRow } from '../../lib/portfolioHealth.ts';
import { href } from '../../app/router.ts';
import { holdingsLookRow } from '../../lib/lookBack.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { useLookBack } from '../lookback/useLookBack.ts';

const ICON: Record<HealthRow['id'], IconName> = { spread: 'layers', reasons: 'question', story: 'calendar', weakest: 'shield', room: 'plus', lookback: 'calendar' };
const TONE_LABEL = { good: 'Looks good', ok: 'Worth a look', bad: 'Needs attention' } as const;

/** "How your 10 look" — a whole-portfolio check-up in plain words, under the My 10 summary. */
export function PortfolioHealth({ items, onOpen }: { items: PortfolioItem[]; onOpen: (h: PortfolioItem) => void }) {
  const look = useLookBack();
  const lookRow = look ? holdingsLookRow(look.calls, look.log) : null;
  const rows: HealthRow[] = [...portfolioHealth(items), ...(lookRow ? [{ id: 'lookback' as const, ...lookRow }] : [])];
  if (!rows.length) return null;
  const { look: toLook, fine } = splitHealth(rows);
  const attention = toLook.length;

  const row = (r: HealthRow) => {
    const target = r.slot !== undefined ? items.find((h) => h.slot === r.slot) : undefined;
    return (
      <li key={r.id} className="check">
        <span className={`check-icon tone-${r.tone}`} role="img" aria-label={TONE_LABEL[r.tone]}>
          <Icon name={r.tone === 'good' ? 'check' : ICON[r.id]} size={15} strokeWidth={2.2} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b className="health-title">{r.title}</b>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{r.body}</p>
          {r.id === 'lookback' && r.action && (
            <a className="btn small health-action" href={href({ name: 'lookback' })}>
              {r.action} <Icon name="chevron" size={14} />
            </a>
          )}
          {target && r.action && (
            <button className="btn small health-action" onClick={() => onOpen(target)}>
              {r.action} <Icon name="chevron" size={14} />
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <section className="card" aria-labelledby="health-head">
      <div className="spread">
        <h2 id="health-head" className="title-m">How your 10 look</h2>
        <span className={`health-badge ${attention ? 'ok' : 'good'}`}>
          {attention ? `${attention} to look at` : 'All good'}
        </span>
      </div>
      <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>A quick check of the whole group — not today’s prices.</p>
      <ul className="health-list">
        {(attention ? toLook : fine).map(row)}
      </ul>
      {/* What's fine stays one line: it needs nothing from you. */}
      {attention > 0 && fine.length > 0 && (
        <details className="section-charts health-fine">
          <summary>
            <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
            {fine.length === 1 ? `Looks good: ${fine[0]!.title}` : `${fine.length} things look good`}
          </summary>
          <ul className="health-list">{fine.map(row)}</ul>
        </details>
      )}
    </section>
  );
}
