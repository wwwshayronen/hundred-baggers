import { Fragment, useState } from 'react';
import type { Report } from '@hb/shared';
import { describeFreshness, freshnessParts, sourceSite, type Freshness } from '../../lib/freshness.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

/** The list of sources with the site each lives on. */
function SourceList({ sources }: { sources: Report['sources'] }) {
  if (!sources.length) return <p className="muted">No sources were listed for this report.</p>;
  return (
    <ul className="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {sources.map((s) => (
        <li key={s.url + s.title}>
          <a className="list-item source-link" href={s.url} target="_blank" rel="noreferrer">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="source-title">{s.title}</div>
              <div className="source-site">{sourceSite(s.url)}</div>
            </div>
            <Icon name="external" size={16} />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function howGathered(f: Freshness): string {
  const { metricCount: total, webResearchCount: web } = f;
  if (!total) return 'This report has no key numbers yet.';
  if (web === 0) return `All ${total} key numbers come from the company’s own filings, through a financial data provider.`;
  if (web === total) {
    return `Claude found all ${total} key numbers by reading the sources below — the company’s reports and trusted finance sites. It never makes numbers up, but it can misread one, so check anything you’ll act on.`;
  }
  return `${total - web} of ${total} key numbers come from the company’s filings through a data provider. Claude found the other ${web} on the web — tap any number on the Numbers tab to see where it came from.`;
}

/** `half`: beside Listen, above the report's tabs. `sourcesOnly`: the same sheet, offered as "the sources" on the Deep dives tab. */
export function ResearchTrust({ report, sourcesOnly = false, half = false }: { report: Report; sourcesOnly?: boolean; half?: boolean }) {
  const [open, setOpen] = useState(false);
  const f = describeFreshness(report);
  return (
    <>
      <button className={`trust-row${f.stale && !sourcesOnly ? ' stale' : ''}${half ? ' half' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="trust-icon"><Icon name="shield" size={18} /></span>
        <span className="trust-text">
          {half ? (
            <><b>{f.sourceCount ? `${f.sourceCount} source${f.sourceCount === 1 ? '' : 's'}` : 'How it was researched'}</b><span>{freshnessParts(f)[0]}</span></>
          ) : sourcesOnly
            ? (f.sourceCount ? `The ${f.sourceCount === 1 ? 'source' : `${f.sourceCount} sources`} behind this research` : 'How this was researched')
            : freshnessParts(f).map((p, i) => (
              <Fragment key={p}>{i > 0 && ' · '}<span className="nowrap">{p}</span></Fragment>
            ))}
        </span>
        {!half && <Icon name="chevron" size={16} />}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Where this comes from">
        <div className="stack" style={{ gap: 18 }}>
          {f.stale && (
            <div className="card tight" style={{ background: 'var(--ok-soft)', borderColor: 'transparent' }}>
              <div className="eyebrow" style={{ color: 'var(--ok)', marginBottom: 4 }}>Getting old</div>
              <p style={{ fontSize: 14 }}>
                Claude last looked at {report.ticker} {f.lastDeepDive?.ago ?? f.researchedAgo}. The price and numbers have probably moved —
                tap <b>Not sure yet — keep researching</b> for a fresh look, or check the latest results yourself.
              </p>
            </div>
          )}

          <section>
            <h3 className="title-m" style={{ marginBottom: 4 }}>How fresh is it?</h3>
            <dl style={{ margin: 0 }}>
              <div className="fact-row"><dt>Researched</dt><dd>{f.researchedOn}<small>{f.researchedAgo}</small></dd></div>
              {f.lastDeepDive && (
                <div className="fact-row"><dt>Latest deep dive</dt><dd>{f.lastDeepDive.date}<small>{f.lastDeepDive.ago}</small></dd></div>
              )}
              {f.numbersThrough && (
                <div className="fact-row"><dt>Company numbers up to</dt><dd>{f.numbersThrough}<small>latest results Claude used</small></dd></div>
              )}
              {f.priceThrough && (
                <div className="fact-row"><dt>Price chart up to</dt><dd>{f.priceThrough}</dd></div>
              )}
            </dl>
            <p className="faint" style={{ fontSize: 12, marginTop: 8 }}>
              Small companies report every three months, so a report’s numbers are always a little behind today.
            </p>
          </section>

          <section>
            <h3 className="title-m" style={{ marginBottom: 6 }}>How the numbers were gathered</h3>
            <p className="body">{howGathered(f)}</p>
          </section>

          <section>
            <h3 className="title-m" style={{ marginBottom: 2 }}>Sources · {f.sourceCount}</h3>
            <SourceList sources={report.sources} />
          </section>

          <div className="card tight" style={{ background: 'var(--accent-soft)', borderColor: 'transparent' }}>
            <div className="eyebrow" style={{ color: 'var(--accent)', marginBottom: 4 }}>Good habit</div>
            <p style={{ fontSize: 14 }}>Before you buy, open the company’s latest results yourself and check that two or three numbers match.</p>
          </div>
        </div>
      </Sheet>
    </>
  );
}
