import type { ReportStatus } from '@hb/shared';
import type { ReportSummary } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { relativeDay } from '../../lib/format.ts';
import { fitBand, listOf, shortName, shortWhat } from '../../lib/history.ts';
import { lookedBackText, type LookReview } from '../../lib/lookBack.ts';
import { callReason, soldShort } from '../../lib/sellCheck.ts';

const STATUS_CHIP: Record<ReportStatus, [string, string]> = {
  new: ['Undecided', 'ok'], researching: ['Researching', 'ok'], added: ['Bought', 'good'], watchlist: ['Watchlist', ''], passed: ['Passed', ''],
};

const researchedWhen = (iso: string) => {
  const d = relativeDay(iso);
  return d === 'Today' || d === 'Yesterday' ? d.toLowerCase() : `on ${d}`;
};

function chipFor(r: ReportSummary): [string, string] {
  if (listOf(r) === 'more') return ['More ideas', ''];
  if (r.status === 'new' && relativeDay(r.createdAt) === 'Today') return ['New', 'good'];
  return r.sold && r.status !== 'added' ? ['Sold', 'sold'] : STATUS_CHIP[r.status];
}

const fitLabel = (r: ReportSummary) => `100× fit ${r.fitScore.toFixed(1)} out of 10, ${fitBand(r.fitScore).word.toLowerCase()}`;

/** Everything about a company you made a call on: what they do, your reason, your look-back, your file. */
export function FullRow({ r, looked, moments }: { r: ReportSummary; looked?: LookReview; moments?: number }) {
  const [label, tone] = chipFor(r);
  const band = fitBand(r.fitScore);
  const why = r.decisionNote && (r.status === 'watchlist' || r.status === 'passed') ? callReason(r) : null;
  const dives = r.days > 1 ? ` · ${r.days - 1} deep dive${r.days > 2 ? 's' : ''}` : '';
  return (
    <a className="list-item history-item" href={href({ name: 'report', id: r.id })}>
      <span className="avatar">{r.ticker.slice(0, 4)}</span>
      <span className="history-body">
        <span className="history-top">
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="row" style={{ gap: 8 }}>
              <b>{r.ticker}</b>
              <span className={`chip ${tone}`} style={{ padding: '2px 8px', fontSize: 11 }}>{label}</span>
            </span>
            <span className="history-name">{r.name}</span>
          </span>
          <span className="history-fit" role="img" aria-label={fitLabel(r)}>
            <b className={`num ${band.tone}`}>{r.fitScore.toFixed(1)}</b>
            <span className="faint">{band.word}</span>
          </span>
        </span>
        {/* Once you've said why, your reason tells you more than the pitch: the pitch gets one line. */}
        {r.oneLiner && <span className={`history-line muted${why ? ' one' : ''}`}>{r.oneLiner}</span>}
        {why && <span className="history-reason"><span className="sr-only">{why.label}: </span>{why.text}</span>}
        {looked && <span className={`history-looked tone-${looked.verdict}`}>{lookedBackText(looked)}</span>}
        <span className="faint history-meta">
          {r.sold && r.status !== 'added' ? `${soldShort(r.sold)} · researched ${researchedWhen(r.createdAt)}` : `${relativeDay(r.createdAt)}${dives}`}
          {!!moments && <> · <span className="history-file">{moments} moments in your file</span></>}
        </span>
      </span>
    </a>
  );
}

/** One of many: its name, what it does in a few words, and its score. No chip when there's nothing to say. */
export function ShortRow({ r }: { r: ReportSummary }) {
  const chip = listOf(r) === 'more' ? null : chipFor(r);
  return (
    <a className="list-item history-item short" href={href({ name: 'report', id: r.id })}>
      <span className={`avatar${r.ticker.length > 4 ? ' long' : ''}`}>{r.ticker.slice(0, 6)}</span>
      <span className="history-body">
        <span className="history-short-top">
          <b>{shortName(r.name)}</b>
          {chip && <span className={`chip ${chip[1]}`}>{chip[0]}</span>}
        </span>
        <span className="history-what muted">{shortWhat(r)}</span>
      </span>
      <b className={`history-score num ${fitBand(r.fitScore).tone}`} role="img" aria-label={fitLabel(r)}>{r.fitScore.toFixed(1)}</b>
    </a>
  );
}
