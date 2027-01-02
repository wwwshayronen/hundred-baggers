import { useEffect, useMemo, useRef, useState } from 'react';
import { api, useResource } from '../../api/index.ts';
import type { ReportSummary } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import { fitBand } from '../../lib/history.ts';
import { callReason } from '../../lib/sellCheck.ts';
import { cleanLookBack } from '../../lib/lookBack.ts';
import { benchIntro, benchItems } from '../../lib/watchBench.ts';
import { Icon } from '../../ui/Icon.tsx';
import { SecondLook } from '../decide/SecondLook.tsx';

/**
 * "Your watchlist" on My 10 — stocks you liked but didn't buy, right where you'd fill
 * an empty slot, with your reason. After two months each one asks for a second look, which opens right here.
 */
export function WatchBench({ reports, openSlots }: { reports: ReportSummary[]; openSlots: number }) {
  const { data: rawLog, error: logError } = useResource('lookback', api.lookBack);
  // Until your earlier looks are in, nobody is called due: a nudge that vanishes a moment later is worse than a late one.
  const logReady = rawLog !== undefined || !!logError;
  const items = useMemo(() => benchItems(reports, Date.now(), cleanLookBack(rawLog ?? null)).map((i) => (logReady ? i : { ...i, secondLook: false })), [reports, rawLog, logReady]);
  const [looking, setLooking] = useState<ReportSummary | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const wasLooking = useRef(false);
  useEffect(() => {
    // The button that opened it may be gone (it's no longer due, or no longer here): don't drop focus at the top of the page.
    if (!looking && wasLooking.current) {
      const t = window.setTimeout(() => { if (document.activeElement === document.body) headRef.current?.focus({ preventScroll: true }); }, 400);
      wasLooking.current = false;
      return () => window.clearTimeout(t);
    }
    wasLooking.current = !!looking;
  }, [looking]);
  const due = items.filter((i) => i.secondLook).length;
  // A full 10 with nothing on the watchlist: nothing to say here.
  if (!items.length && openSlots <= 0 && !looking) return null;

  return (
    <section className="card" id="watchlist" aria-labelledby="bench-head">
      <div className="spread">
        <h2 ref={headRef} tabIndex={-1} id="bench-head" className="title-m">Your watchlist</h2>
        {items.length > 0 && (
          <span className={`health-badge ${due ? 'ok' : 'good'}`}>
            {due ? `${due} for a second look` : `${items.length} waiting`}
          </span>
        )}
      </div>
      <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>{benchIntro(openSlots, items.length)}</p>

      {items.length > 0 && (
        <ul className="bench-list">
          {items.map((it) => {
            const r = it.report;
            const band = fitBand(r.fitScore);
            return (
              <li key={r.id}>
                <a className="list-item bench-item" href={href({ name: 'report', id: r.id })}>
                  <span className="avatar">{r.ticker.slice(0, 4)}</span>
                  <span className="history-body">
                    <span className="history-top">
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <b>{r.ticker}</b>
                        <span className="history-name">{r.name}</span>
                      </span>
                      <span className="history-fit" aria-label={`100× fit ${r.fitScore.toFixed(1)} out of 10, ${band.word.toLowerCase()}`}>
                        <b className={`num ${band.tone}`}>{r.fitScore.toFixed(1)}</b>
                        <span className="faint">{band.word}</span>
                      </span>
                      <Icon name="chevron" size={16} />
                    </span>
                    {r.decisionNote && <span className="history-reason"><span className="sr-only">{callReason(r)!.label}: </span>{callReason(r)!.text}</span>}
                    <span className={`bench-since ${it.secondLook ? 'ok' : 'faint'}`}>
                      {it.secondLook && <span className="story-due-dot" aria-hidden="true" />}
                      {it.since}{it.looked && ` · ${it.looked}`}
                    </span>
                  </span>
                </a>
                {it.secondLook && (
                  <button className="btn small bench-look" onClick={() => setLooking(r)} aria-label={`Take a second look at ${r.ticker}`}>
                    <Icon name="search" size={16} /> Take a second look <span className="faint">· 2 min</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* A new account has no past research to point at yet. */}
      {reports.length > 0 && (
        <a className="btn small bench-all" href={href({ name: 'history' })}>
          {items.length ? 'All your research in History' : 'See past picks in History'} <Icon name="chevron" size={14} />
        </a>
      )}

      <SecondLook stock={looking} onClose={() => setLooking(null)} />
    </section>
  );
}
