import { useMemo, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { cleanLookBack } from '../../lib/lookBack.ts';
import { buildStockFile, caseWord, changeText, momentSentence, fileLine, FILE_PREVIEW, momentDate, showAllLabel, type FileHolding, type Moment, type MomentKind, type StockFile, type ThenNow } from '../../lib/stockFile.ts';
import { useTalks } from '../share/useTalks.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';

const ICON: Record<MomentKind, IconName> = {
  researched: 'sparkle', dive: 'search', tip: 'question', call: 'check', asked: 'layers', story: 'book', kept: 'anchor', sold: 'exit', lookback: 'calendar', talk: 'share', waiting: 'search',
};
const CALL_ICON = { added: 'plus', watchlist: 'bell', passed: 'x' } as const satisfies Record<NonNullable<Moment['call']>, IconName>;
const callIcon = (m: Moment): IconName => (m.call ? CALL_ICON[m.call] : ICON[m.kind]);

/** Where "Your file" lives: the report's Story tab, pointed out. */
export const fileHref = (reportId: string) => href({ name: 'report', id: reportId, tab: 'story', focus: ['file'] });

/**
 * The file on one stock, from what's already loaded (My 10, look-backs, tips — shared, cached). Undefined until the
 * report is there. If My 10 can't load, an added stock still has its call date on the report.
 */
export function useStockFile(report: Report | null | undefined): StockFile | undefined {
  const { data: holdings } = useResource('portfolio', api.portfolio);
  const { data: rawLook } = useResource('lookback', api.lookBack);
  const { data: tips } = useResource('tips', api.tips);
  const talks = useTalks();
  return useMemo(() => {
    if (!report) return undefined;
    const h = holdings?.find((x) => x.reportId === report.id);
    const holding: FileHolding | null = h ?? (report.status === 'added' && report.decidedAt ? { addedAt: report.decidedAt } : null);
    const review = cleanLookBack(rawLook ?? null).reviews[report.id] ?? null;
    return buildStockFile({ report, holding, review, tips: tips ?? [], talks: talks?.[report.id]?.talks });
  }, [holdings, rawLook, tips, talks, report]);
}

/** Fit score when you made your call next to the score now — the research, not the price. */
function ThenNowRow({ t }: { t: ThenNow }) {
  return (
    <div className={`file-then is-${t.tone}`} role="group" aria-label={t.text}>
      <div aria-hidden="true">
        <span className="file-then-num num">{t.then.toFixed(1)}</span>
        <span className="file-then-label">{t.when.charAt(0).toUpperCase() + t.when.slice(1)}<br /><span className="faint">{t.ago}</span></span>
      </div>
      <span className="file-then-arrow" aria-hidden="true">→</span>
      <div aria-hidden="true">
        <span className="file-then-num num now">{t.now.toFixed(1)}</span>
        <span className="file-then-label">Now<br /><span className="faint">{t.dives ? `after ${t.dives} deep dive${t.dives === 1 ? '' : 's'}` : 'no new research'}</span></span>
      </div>
      <span className={`file-then-pill ${t.tone}`} aria-hidden="true">{caseWord(t.tone)}</span>
    </div>
  );
}

function MomentRow({ m, reportId, revealed }: { m: Moment; reportId: string; revealed?: boolean }) {
  const change = m.kind === 'dive' ? changeText(m.change) : null;
  const changeTone = m.change && m.change > 0.04 ? 'good' : m.change && m.change < -0.04 ? 'bad' : 'neutral';
  return (
    <li className={`file-moment ${m.mine ? 'mine' : 'claude'} is-${m.tone}${m.upcoming ? ' upcoming' : ''}${revealed ? ' revealed' : ''}`}>
      <span className="file-dot" aria-hidden="true"><Icon name={callIcon(m)} size={14} strokeWidth={2.2} /></span>
      <div className="file-body">
        {/* One sentence for a screen reader; the pieces below are for the eye. */}
        <span className="sr-only">{momentSentence(m)}</span>
        <div className="file-seen" aria-hidden="true">
          {m.upcoming
            ? <span className="file-when">Coming up · Claude</span>
            : <span className="file-when"><time dateTime={m.at}>{momentDate(m.at)}</time>{m.mine ? '' : ' · Claude'}
              {change && <span className={`file-change ${changeTone}`}>{change}</span>}</span>}
          <b className="file-title">{m.title}</b>
          {m.detail && <span className="file-detail">{m.detail}</span>}
          {m.quote && <blockquote className="decided-note file-quote"><span className="faint">{m.quote.label}</span>{m.quote.text}</blockquote>}
          {m.after && <span className="file-detail">{m.after}</span>}
        </div>
        {m.kind === 'dive' && m.day && (
          <a className="file-link" href={href({ name: 'report', id: reportId, tab: 'dives', focus: [`day-${m.day}`] })}>
            Read this dive<span className="sr-only">: {m.title.replace(/^Deep dive: /, '')}</span> <Icon name="chevron" size={14} />
          </a>
        )}
      </div>
    </li>
  );
}

/**
 * "Your file on <TICKER>" — on the report, once you've done something with the stock: Claude's research and your
 * calls, check-ups and look-backs in one timeline, with the fit score then vs. now. Nothing for a stock you haven't
 * touched (the report already is the whole story then).
 */
export function YourFile({ report }: { report: Report }) {
  const file = useStockFile(report);
  const [all, setAll] = useState(false);

  if (!file?.mine) return null;
  const shown = all ? file.moments : file.moments.slice(0, FILE_PREVIEW);
  const more = showAllLabel(file.moments.length);

  return (
    <section className="card file" aria-labelledby="file-title" data-spot="file">
      <h3 id="file-title" className="title-m" tabIndex={-1} data-spot-focus="">Your file on {report.ticker}</h3>
      <p className="muted file-sub">What you decided and why, next to what the research found — newest first.</p>
      {file.thenNow && <ThenNowRow t={file.thenNow} />}
      {file.waiting && (
        <ul className="file-list file-next" aria-label="Coming up">
          <MomentRow m={file.waiting} reportId={report.id} />
        </ul>
      )}
      <ol className="file-list" aria-label={`${file.moments.length} moments with ${report.ticker}, newest first`}>
        {shown.map((m, i) => <MomentRow key={`${m.kind}-${m.at}-${i}`} m={m} reportId={report.id} revealed={i >= FILE_PREVIEW} />)}
      </ol>
      {more && (
        <button className="btn ghost small block" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? 'Show less' : more}
        </button>
      )}
      <p className="faint file-foot">The numbers are Claude’s 0–10 100× fit score for the research — not the share price, and not a signal to buy or sell on its own.</p>
    </section>
  );
}

/**
 * The way into the file from where you think about a stock (the My 10 holding sheet, look-backs):
 * "Your file on TIDE · 7 moments · fit 7.1 → 8.2 since you bought it". Nothing until there is a file.
 */
export function FileEntry({ report, onClick }: { report: Report | null | undefined; onClick?: () => void }) {
  const file = useStockFile(report);
  if (!report || !file?.mine) return null;
  return (
    <a className="sell-link file-entry" href={fileHref(report.id)} onClick={onClick}>
      <span className="tip-entry-icon" aria-hidden="true"><Icon name="book" size={18} /></span>
      <span style={{ flex: 1, minWidth: 0 }}><b>Your file on {report.ticker}</b><span className="faint">{fileLine(file)}</span></span>
      <Icon name="chevron" size={16} />
    </a>
  );
}

/**
 * The sell check's first step: how Claude's research moved since you bought it, before you pick a reason
 * ("Case stronger since you bought it — fit 7.1 → 8.2"), with the way to the whole file.
 */
export function FileSince({ report }: { report: Report | null | undefined }) {
  const file = useStockFile(report);
  const t = file?.thenNow;
  if (!report || !t) return null;
  const dives = t.dives ? `, after ${t.dives} deep dive${t.dives === 1 ? '' : 's'}` : '';
  return (
    <div className={`file-since is-${t.tone}`}>
      <span>
        <b className="case">{caseWord(t.tone)}</b> {t.when.replace(/^when /, 'since ')}: {t.tone === 'neutral'
          ? <>Claude’s fit score is still <b className="num">{t.now.toFixed(1)}</b>{dives}.</>
          : <>Claude’s fit score went from <b className="num">{t.then.toFixed(1)}</b> to <b className="num">{t.now.toFixed(1)}</b>{dives}.</>}
        {' '}That’s the research, not the price.
      </span>
      <a href={fileHref(report.id)}>See your file on {report.ticker} <Icon name="chevron" size={14} /></a>
    </div>
  );
}
