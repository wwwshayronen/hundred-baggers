import { useMemo } from 'react';
import type { Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import type { ReportSummary } from '../../api/types.ts';
import { href } from '../../app/router.ts';
import {
  PICKS_KEY, cleanTraits, companiesLike, likeSearch, matchPicks, sharedLine, traitCounts, traitFacts, traitsHad,
} from '../../lib/findTraits.ts';
import { fitBand } from '../../lib/history.ts';
import { storage } from '../../lib/storage.ts';
import { Icon } from '../../ui/Icon.tsx';
import { TraitMarks } from '../find/TraitMarks.tsx';

const factsOf = (r: ReportSummary) => r.facts;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Under the checklist: how this company matches the traits you last searched by, and the other researched
 * companies that share most of its traits — read from the same research, never a recommendation.
 */
export function LikeThis({ report }: { report: Report }) {
  const { data } = useResource('reports', api.reports);
  const self = useMemo(() => traitFacts(report), [report]);
  const picks = useMemo(() => cleanTraits(storage.get<string[]>(PICKS_KEY, [])), []);
  const match = matchPicks(self, picks);
  const had = traitsHad(self);

  const others = useMemo(() => (data ?? []).filter((r) => r.facts), [data]);
  const like = useMemo(() => companiesLike(report.id, self, others, factsOf), [report.id, self, others]);
  const search = useMemo(() => {
    const withSelf = others.some((r) => r.id === report.id) ? others : [...others, { facts: self } as ReportSummary];
    return likeSearch(self, traitCounts(withSelf, factsOf));
  }, [others, report.id, self]);

  if (had.length < 2 && !match) return null;

  return (
    <section className="card rise like" aria-labelledby="like-title" data-spot="like">
      {match ? (
        <div className="like-match">
          <div className="eyebrow">What you look for</div>
          <p className="like-match-line" id="like-match-line">{match.line}</p>
          <TraitMarks has={match.has} />
          <a className="like-link" href={href({ name: 'find', traits: picks })}>Change what you look for <Icon name="chevron" size={14} /></a>
        </div>
      ) : (
        <a className="lesson-try like-pick" href={href({ name: 'find' })}>
          <span className="lesson-try-icon" aria-hidden="true"><Icon name="check" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>Pick what matters to you</b>
            <span className="muted">{report.ticker} has {had.length} of the 10 traits you can search by — see how it matches yours.</span>
          </span>
          <Icon name="chevron" size={16} />
        </a>
      )}

      <div>
        <h3 id="like-title" className="title-m">Companies like this</h3>
        <p className="muted like-sub">Other companies Claude researched that share the most of {report.ticker}’s traits.</p>
      </div>
      {data === undefined && <div className="skeleton" style={{ height: 72 }} aria-label="Loading similar companies" />}
      {data && like.length === 0 && (
        <p className="muted like-empty">None of the other companies shares two of its traits yet. Claude researches a new one every morning.</p>
      )}
      {like.length > 0 && (
        <ul className="like-list">
          {like.map(({ item: r, shared }) => {
            const band = fitBand(r.fitScore);
            return (
              <li key={r.id}>
                <a className="like-row" href={href({ name: 'report', id: r.id })}
                  aria-label={`${r.ticker}, ${r.name}. Shares ${plural(shared.length, 'trait')}: ${sharedLine(shared, shared.length)}. 100× fit ${r.fitScore.toFixed(1)}, ${band.word.toLowerCase()}.`}>
                  <span className="avatar" aria-hidden="true">{r.ticker.slice(0, 4)}</span>
                  <span className="like-row-main" aria-hidden="true">
                    <span className="like-row-top"><b>{r.ticker}</b><span className="like-row-name">{r.name}</span></span>
                    <span className="like-row-shared"><b>Shares {shared.length}</b> · {sharedLine(shared)}</span>
                  </span>
                  <span className="like-fit" aria-hidden="true"><b className={`num ${band.tone}`}>{r.fitScore.toFixed(1)}</b><span className="faint">fit</span></span>
                  <Icon name="chevron" size={16} />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {search.length > 0 && (
        <a className="btn ghost block" href={href({ name: 'find', traits: search })}>
          <Icon name="search" size={18} /> Find more like this
        </a>
      )}
      <p className="faint like-note">Alike in what the research found — not in price or risk. Worth a look, not a reason to buy.</p>
    </section>
  );
}
