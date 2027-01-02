import type { PortfolioItem } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { fitAverage, fitBand, fitBandCounts } from '../../lib/fitExplain.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

/** What the score is — the same words as on a report's fit sheet. */
function WhatItIs() {
  return (
    <div className="card tight fit-what">
      <p>
        Claude’s judgement of how closely a company looks like the biggest winners did <i>before</i> they grew: small,
        growing, earning a lot on its money, run by owners, at a sensible price. It’s not a forecast and not a price target.
      </p>
    </div>
  );
}

const learnLink = (
  <a className="btn ghost small" style={{ alignSelf: 'flex-start' }} href={href({ name: 'learn', term: 'fit-score' })}>
    More in Investing words <Icon name="chevron" size={14} />
  </a>
);

/**
 * History's "What's the 100× fit?": the four bands with how many of the researched companies sit in each, so the
 * words next to every row (Rare fit, Partial fit…) mean something concrete.
 */
export function FitGuideSheet({ open, onClose, scores }: { open: boolean; onClose: () => void; scores: number[] }) {
  const counts = fitBandCounts(scores);
  return (
    <Sheet open={open} onClose={onClose} title="What’s the 100× fit?">
      {open && (
        <div className="stack" style={{ gap: 18 }}>
          <WhatItIs />
          <section className="stack" style={{ gap: 10 }} aria-labelledby="fit-bands">
            <h3 id="fit-bands" className="title-m">The four bands</h3>
            <ul className="fit-bands" role="list">
              {counts.map(({ band, n }, i) => {
                const top = i === 0 ? '10' : (counts[i - 1]!.band.min - 0.1).toFixed(1);
                return (
                  <li key={band.min}>
                    <span className={`num ${band.tone}`}>{band.min === 0 ? `0–${top}` : band.min === 8 ? '8+' : `${band.min}–${top}`}</span>
                    <span><b>{band.label}</b><span className="muted" style={{ display: 'block', fontSize: 13 }}>{band.line}</span></span>
                    <span className="faint num" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{n} of {scores.length}</span>
                  </li>
                );
              })}
            </ul>
            {scores.length > 0 && (
              <p className="faint" style={{ fontSize: 12 }}>
                Out of the {scores.length} compan{scores.length === 1 ? 'y' : 'ies'} Claude has researched for you.
              </p>
            )}
          </section>
          <p className="body">Tap the score at the top of any report to see what lifts it and what holds it back.</p>
          {learnLink}
        </div>
      )}
    </Sheet>
  );
}

/**
 * My 10's "Avg 100× fit", explained: the band of the average, how many holdings are a good fit or better, and
 * each holding lowest first — a tap opens that stock's own fit sheet.
 */
export function AvgFitSheet({ open, onClose, items }: { open: boolean; onClose: () => void; items: PortfolioItem[] }) {
  const a = fitAverage(items.map((i) => i.fitScore));
  const rows = items
    .filter((i): i is PortfolioItem & { fitScore: number } => i.fitScore !== null)
    .sort((x, y) => x.fitScore - y.fitScore);
  return (
    <Sheet open={open} onClose={onClose} title="Your 10’s 100× fit">
      {open && (
        <div className="stack" style={{ gap: 18 }}>
          {a ? (
            <div className="stack" style={{ gap: 6 }}>
              <div className="row" style={{ gap: 10, alignItems: 'baseline' }}>
                <span className="num" style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em' }}>{a.avg.toFixed(1)}</span>
                <span className="faint">average</span>
                <span className={`chip ${a.band.tone}`} style={{ marginLeft: 'auto' }}>{a.band.label}</span>
              </div>
              <p className="body">{a.line}</p>
            </div>
          ) : (
            <p className="body">Once you add a stock to your 10, its 100× fit shows here — and the average of all of them.</p>
          )}
          <WhatItIs />
          {rows.length > 0 && (
            <section className="stack" style={{ gap: 4 }} aria-labelledby="fit-yours">
              <h3 id="fit-yours" className="title-m">Each stock, lowest first</h3>
              <p className="muted" style={{ fontSize: 13 }}>Open one to see what lifts its score and what holds it back.</p>
              <ul className="fit-cmp-list" role="list">
                {rows.map((h) => {
                  const b = fitBand(h.fitScore);
                  return (
                    <li key={h.slot}>
                      <a className="fit-holding" href={href({ name: 'report', id: h.reportId, focus: ['fit'] })}>
                        <span className="avatar" style={{ width: 36, height: 36 }}>{h.ticker.slice(0, 4)}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <b>{h.ticker}</b>
                          <span className={`fit-status ${b.tone}`} style={{ display: 'block' }}>{b.label}</span>
                        </span>
                        <b className={`num ${b.tone}`}>{h.fitScore.toFixed(1)}</b>
                        <Icon name="chevron" size={16} />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <p className="faint" style={{ fontSize: 12 }}>
            An average hides the spread: in a 10-stock plan one or two big winners usually carry the rest, so read each
            stock’s reasons, not just this number. It isn’t a forecast for your money.
          </p>
          {learnLink}
        </div>
      )}
    </Sheet>
  );
}
