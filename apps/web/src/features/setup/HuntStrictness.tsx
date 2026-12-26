import type { ReportSummary } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import type { FilterKey } from '../../lib/filterHelp.ts';
import { STRICTNESS, narrowestLine, type HuntCheck } from '../../lib/huntCheck.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

type Check = HuntCheck<ReportSummary>;

/** How strict the filters are together, shown on companies Claude really researched. */
export function HuntStrictness({ check, markets, onFilter, onList }: { check: Check; markets: string[]; onFilter: (k: FilterKey) => void; onList: () => void }) {
  if (check.strictness === 'unknown') {
    return (
      <div className="hunt-check">
        <p className="hunt-narrow">{markets.length
          ? `Claude hasn’t researched a company in ${markets.length === 1 ? markets[0] : 'these markets'} yet, so there’s nothing to try your filters on.`
          : 'Pick at least one market, so Claude knows where to look.'}</p>
      </div>
    );
  }
  const level = STRICTNESS[check.strictness];
  const worst = check.narrowest ? { key: check.narrowest.key, ...narrowestLine(check.narrowest) } : null;
  return (
    <div className="hunt-check">
      <div className="spread" style={{ gap: 10 }}>
        <span className="hunt-count"><b className="num">{check.fit.length} of {check.total}</b> companies fit</span>
        <span className={`chip ${level.tone}`}>{level.label}</span>
      </div>
      <div className="hunt-bar" aria-hidden="true"><i className={level.tone} style={{ transform: `scaleX(${check.fit.length / check.total})` }} /></div>
      <p className="hunt-narrow">
        {worst ? <><button className="hunt-link" onClick={() => onFilter(worst.key)}>{worst.name}</button> {worst.rest}</> : 'None of your filters leaves out a company so far.'}
      </p>
      <button className="hunt-more" onClick={onList}>See the {check.total} Claude has researched<Icon name="chevron" size={14} /></button>
    </div>
  );
}

/** The companies behind the count: who fits, who doesn't and why. */
export function HuntCheckSheet({ open, check, onClose }: { open: boolean; check: Check | null; onClose: () => void }) {
  return (
    <Sheet open={open && !!check} onClose={onClose} title="Your filters, tried out">
      {check && (
        <div className="stack" style={{ gap: 18 }}>
          <p className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
            These are the {check.total} companies Claude has researched so far, not the whole market. Most were found with the standard
            filters, so read this as a feel for how strict yours are. When a company just misses a number, Claude may still pick it, and says so.
          </p>
          {check.out.length > 0 && (
            <div>
              <h3 className="title-s">Left out: {check.out.length}</h3>
              <ul className="hunt-list">
                {check.out.map(({ item, why }) => <Row key={item.id} r={item} note={why.join(' · ')} onOpen={onClose} />)}
              </ul>
            </div>
          )}
          {check.fit.length > 0 && (
            <div>
              <h3 className="title-s">Fit: {check.fit.length}</h3>
              <ul className="hunt-list">{check.fit.map((r) => <Row key={r.id} r={r} onOpen={onClose} />)}</ul>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

function Row({ r, note, onOpen }: { r: ReportSummary; note?: string; onOpen: () => void }) {
  return (
    <li>
      <a href={href({ name: 'report', id: r.id })} onClick={onOpen}>
        <span style={{ flex: 1, minWidth: 0 }}><b>{r.name}</b> <span className="faint">{r.ticker}</span>{note && <span className="hunt-why">{note}</span>}</span>
        <Icon name="chevron" size={14} />
      </a>
    </li>
  );
}
