import { useState } from 'react';
import type { Report, StoryAnswer } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { riskKind, SIGNAL_PLACES, signalPlaces, watching, type RiskInfo, type SignalPlace } from '../../lib/riskGuide.ts';
import { KEEP_LABELS, RETHINK_LABELS } from '../../lib/storyCheck.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Worded, useMarked } from '../../ui/PlainWords.tsx';
import type { Segment } from '../../lib/plainWords.ts';
import { MoneyLine } from './MoneyNote.tsx';

/**
 * The Risks tab: what could go wrong and what kind of risk each is, then what to watch (with where you'd see it and
 * your own check-ups, if you own it), then the other side. The research's sentences are never rewritten.
 */
export function RisksTab({ report }: { report: Report }) {
  return (
    <>
      <MoneyLine report={report} texts={[...report.bear, ...report.mustGoRight, ...report.killSwitches, ...report.bull]} />
      {report.bear.length > 0 && <CouldFail items={report.bear} />}
      {(report.mustGoRight.length > 0 || report.killSwitches.length > 0) && <Watch report={report} />}
      {report.bull.length > 0 && <CouldWork items={report.bull} />}
    </>
  );
}

function CouldFail({ items }: { items: string[] }) {
  const marked = useMarked(items);
  const kinds = items.map(riskKind);
  return (
    <section className="card rise" data-spot="bear" aria-labelledby="bear-title">
      <h3 className="title-m" id="bear-title">Why it could fail</h3>
      <p className="muted risk-hint">Read this twice.{kinds.some(Boolean) && ' Tap a heading to see what that kind of risk can do.'}</p>
      {items.map((t, i) => <Risk key={i} text={t} segs={marked?.[i]} kind={kinds[i]!} labelled={kinds.some(Boolean)} spot={`bear-${i}`} />)}
    </section>
  );
}

/** `labelled`: others in the list have a heading, so one we can't place gets a plain one instead of seeming to belong above. */
function Risk({ text, segs, kind, labelled, spot }: { text: string; segs?: Segment[]; kind: RiskInfo | null; labelled: boolean; spot: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="risk" data-spot={spot}>
      {kind ? (
        <h4>
          <button type="button" className="story-head risk-head" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span>{kind.label}</span>
            <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
          </button>
        </h4>
      ) : labelled && <h4 className="story-head risk-head">Another risk</h4>}
      <p className="risk-text"><Worded text={text} segs={segs} /></p>
      {kind && open && (
        <div className="risk-more">
          <p><b>This kind of risk, in any company:</b> {kind.means}</p>
          <p><b>What to look for:</b> {kind.look}</p>
        </div>
      )}
    </div>
  );
}

const TONE: Record<StoryAnswer, string> = { good: 'good', unsure: 'ok', bad: 'bad' };

function Watch({ report }: { report: Report }) {
  const { data: holdings } = useResource('portfolio', api.portfolio);
  const mine = holdings?.find((h) => h.reportId === report.id);
  const w = mine && watching(mine, report);
  const { mustGoRight: must, killSwitches: kill } = report;
  const marked = useMarked([...must, ...kill]);
  const places = kill.map(signalPlaces);
  const used = (Object.keys(SIGNAL_PLACES) as SignalPlace[]).filter((p) => places.some((x) => x.includes(p)));

  return (
    <section className="card rise" aria-labelledby="watch-title">
      <h3 className="title-m" id="watch-title">What to watch</h3>
      {mine && w ? (
        <a className={`risk-check${w.due ? ' due' : ''}`} href={href({ name: 'portfolio', slot: mine.slot, check: true })}>
          <Icon name="calendar" size={18} />
          <span><b>You own this.</b> {w.line}</span>
          <Icon name="chevron" size={16} />
        </a>
      ) : holdings && (
        <p className="muted risk-hint">If you add {report.ticker} to your 10, the app asks you about these every 3 months.</p>
      )}

      {must.length > 0 && (
        <div className="risk-group" data-spot="must">
          <h4 className="title-s">What must go right</h4>
          <p className="faint">If these don’t happen, 100× won’t either</p>
          {must.map((t, i) => (
            <div key={i} className="risk" data-spot={`must-${i}`}>
              <p className="risk-text"><Worded text={t} segs={marked?.[i]} /></p>
              <Answer a={w?.keep[i]} labels={KEEP_LABELS} />
            </div>
          ))}
        </div>
      )}

      {kill.length > 0 && (
        <div className="risk-group" data-spot="kill">
          <h4 className="title-s">Sell signals</h4>
          <p className="faint">If one of these happens, think again, whatever the price is doing</p>
          {kill.map((t, i) => (
            <div key={i} className="risk" data-spot={`kill-${i}`}>
              <p className="risk-text"><Worded text={t} segs={marked?.[must.length + i]} /></p>
              <p className="risk-where"><Icon name="search" size={14} /> You’d see it {places[i]!.map((p) => SIGNAL_PLACES[p].label.toLowerCase()).join(' or ')}</p>
              <Answer a={w?.rethink[i]} labels={RETHINK_LABELS} />
            </div>
          ))}
          <details className="risk-how">
            <summary>How do I check these?<span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span></summary>
            <dl>
              {used.map((p) => <div key={p}><dt>{SIGNAL_PLACES[p].label}</dt><dd>{SIGNAL_PLACES[p].how}</dd></div>)}
            </dl>
          </details>
        </div>
      )}
    </section>
  );
}

/** Your latest check-up answer on this point. */
function Answer({ a, labels }: { a?: StoryAnswer | null; labels: Record<StoryAnswer, string> }) {
  if (!a) return null;
  return <p className="risk-answer"><span className={`chip ${TONE[a]}`}><span className="sr-only">Your last check: </span>{labels[a]}</span></p>;
}

function CouldWork({ items }: { items: string[] }) {
  const marked = useMarked(items);
  return (
    <section className="card rise" data-spot="bull" aria-labelledby="bull-title">
      <h3 className="title-m" id="bull-title">Why it could work</h3>
      <p className="muted risk-hint">The other side of the story</p>
      {items.map((t, i) => (
        <div key={i} className="check" data-spot={`bull-${i}`}>
          <span className="check-icon tone-good"><Icon name="check" size={15} strokeWidth={2.2} /></span>
          <p><Worded text={t} segs={marked?.[i]} /></p>
        </div>
      ))}
    </section>
  );
}
