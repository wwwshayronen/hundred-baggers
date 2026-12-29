import type { Report } from '@hb/shared';
import { href, type Route } from '../../app/router.ts';
import {
  LESSON_MAX, LOOK_VERDICTS, followUp, sameCallQuestion, verdictLabel, type LookVerdict, type PastCall, type SinceItem,
} from '../../lib/lookBack.ts';
import { Icon } from '../../ui/Icon.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';

/** The pieces of looking back at one call, shared by the look-back round and the check-up of your 10. */

const nextRoute = (to: 'sell' | 'report' | 'story', c: PastCall): Route =>
  to === 'sell' && c.slot ? { name: 'sell', slot: c.slot }
  : to === 'story' && c.slot ? { name: 'portfolio', slot: c.slot }
  : { name: 'report', id: c.id };

/** What has happened since you made the call. */
export function SinceThen({ since, ready, reportId }: { since: SinceItem[]; ready: boolean; reportId: Report['id'] }) {
  return (
    <section className="lookback-since" aria-labelledby="lb-since" aria-busy={!ready}>
      <h2 id="lb-since" className="label-s">Since then</h2>
      {!ready ? <div className="skeleton" style={{ height: 56 }} /> : (
        <ul className="lookback-events">
          {since.map((s, i) => (
            <li key={i} className={`is-${s.kind}`}>
              <span className="lookback-dot" aria-hidden="true" />
              <span style={{ flex: 1, minWidth: 0 }}>
                {s.day
                  ? <a href={href({ name: 'report', id: reportId, tab: 'dives' })}>{s.text}</a>
                  : <span>{s.text}</span>}
                {s.detail && <span className="faint lookback-detail">{s.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "Would you still buy it?", what your answer means, and a line for future you. */
export function SameCall({ call, verdict, lesson, onVerdict, onLesson, onNext, onEnter, storyAbove = false }: {
  call: PastCall; verdict: LookVerdict | null; lesson: string;
  onVerdict: (v: LookVerdict) => void; onLesson: (s: string) => void;
  /** Following the one next step: save first, then go there. */
  onNext: (to: Route) => void; onEnter?: () => void;
  /** The story questions are on this same page, so "not sure" points up instead of away. */
  storyAbove?: boolean;
}) {
  const answered = verdict ? followUp(call, verdict) : null;
  const follow = answered?.next?.to === 'story' && storyAbove
    ? { ...answered, body: 'The story questions above usually settle it. You can leave this at “not sure”.', next: undefined }
    : answered;
  return (
    <>
      <section className="lookback-ask" aria-labelledby="lb-ask">
        <h2 id="lb-ask" className="title-s">{sameCallQuestion(call)}</h2>
        <div className="lesson-options" role="radiogroup" aria-labelledby="lb-ask" onKeyDown={onRadioKeys}>
          {LOOK_VERDICTS.map((v, i) => (
            <button key={v} type="button" role="radio" aria-checked={verdict === v} tabIndex={tabStop(verdict, v, i === 0)}
              className={`lesson-option sell-option${verdict === v ? ' on' : ''}`} onClick={() => onVerdict(v)}>
              <span className="sell-radio" aria-hidden="true" />
              <span style={{ flex: 1, minWidth: 0 }}><b>{verdictLabel(v, call.kind)}</b></span>
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {follow && (
            <div className={`story-verdict tone-${follow.tone} lookback-follow`}>
              <b>{follow.title}</b>
              <p>{follow.body}</p>
              {follow.next && (
                <>
                  <a className="lookback-next" href={href(nextRoute(follow.next.to, call))} aria-describedby="lb-next-hint"
                    onClick={(e) => {
                      // Following the next step keeps your answer: save it first, then go.
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                      e.preventDefault();
                      onNext(nextRoute(follow.next!.to, call));
                    }}>
                    {follow.next.label} <Icon name="chevron" size={14} />
                  </a>
                  <span id="lb-next-hint" className="faint lookback-next-hint">Your answer is saved first.</span>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {verdict && (
        <div className="field lookback-lesson">
          <label htmlFor="lb-lesson" className="title-s plan-label">A line for future you <span className="faint">(optional)</span></label>
          <input id="lb-lesson" className="input" maxLength={LESSON_MAX} autoComplete="off"
            placeholder={verdict === 'different' ? 'e.g. I bought on excitement, not numbers' : 'e.g. Wait for a second year of results'}
            value={lesson} onChange={(e) => onLesson(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') onEnter?.(); }} />
        </div>
      )}
    </>
  );
}
