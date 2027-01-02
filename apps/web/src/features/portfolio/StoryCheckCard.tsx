import { Fragment, useEffect, useMemo, useState } from 'react';
import type { Report, StoryAnswer, StoryCheck } from '@hb/shared';
import { api, invalidate } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import {
  LOOK_UP, checkStops, fillSame, isFix, lookUpUrl, readCheckDraft, sameAsLast,
  type Answers, type CheckDraft, type CheckQuestion, type CheckStop,
} from '../../lib/checkPlan.ts';
import { SIGNAL_PLACES } from '../../lib/riskGuide.ts';
import { storage } from '../../lib/storage.ts';
import { CHECK_EVERY_DAYS, KEEP_LABELS, RETHINK_LABELS, checkTiming, inWords, startingAnswers, verdict } from '../../lib/storyCheck.ts';
import { Icon } from '../../ui/Icon.tsx';
import { onRadioKeys, tabStop } from '../../ui/radio.ts';
import { useToast } from '../../ui/Toast.tsx';

const ORDER: StoryAnswer[] = ['good', 'unsure', 'bad'];
const CHIP: Record<StoryAnswer, string> = { good: 'good', unsure: 'ok', bad: 'bad' };
const LABELS = { keep: KEEP_LABELS, rethink: RETHINK_LABELS };
const LIST_TITLE = { keep: 'Needs to keep happening', rethink: 'Rethink if this happens' };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
const draftKey = (slot: number) => `hb:check:${slot}`;
/** Half-done answers left on this device for this holding, if they still fit it. */
export const checkDraft = (h: PortfolioItem, report: Report) => readCheckDraft(storage.get<unknown>(draftKey(h.slot), null), h, report);
/** Saved: the half-done copy on this device isn't needed any more. */
export const forgetCheckDraft = (slot: number) => storage.set(draftKey(slot), null);

/**
 * "Is the story still true?" — the research's two lists as a short quarterly check-up. You look in one place at a time
 * (results, insider trades, news) and answer what it covers; next time, last time's answers are there to compare with.
 * Half-done answers stay on this device, because looking things up takes you out of the app.
 * With `onAnswers` it's one part of a longer page that does the saving: it hands over the answers once all are in (else null).
 */
export function StoryCheckCard({ holding: h, report, onAnswers }: {
  holding: PortfolioItem; report: Report; onAnswers?: (a: Pick<StoryCheck, 'keep' | 'rethink'> | null) => void;
}) {
  const timing = checkTiming(h);
  const stops = useMemo(() => checkStops(report), [report]);
  const last: Answers = startingAnswers(h.storyCheck, report.mustGoRight.length, report.killSwitches.length);
  const blank: Answers = startingAnswers(undefined, report.mustGoRight.length, report.killSwitches.length);
  const hasSaved = !!h.storyCheck && [...last.keep, ...last.rethink].every((a) => a !== null);
  const fixing = hasSaved && isFix(h.storyCheck);
  const [draft] = useState(() => checkDraft(h, report));
  const [resumed, setResumed] = useState(!!draft);
  const [editing, setEditing] = useState(!!draft || timing.due || !hasSaved);
  const [answers, setAnswers] = useState<Answers>(draft ?? blank);
  /** Just saved: show those answers, not the older ones, until your 10 reloads. */
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const shown = editing || saved ? answers : last;
  const flat = [...shown.keep, ...shown.rethink];
  const total = flat.length;
  const answered = flat.filter((a) => a !== null).length;
  const complete = answered === total;
  const result = complete ? verdict({ keep: shown.keep as StoryAnswer[], rethink: shown.rethink as StoryAnswer[] }) : null;

  useEffect(() => {
    onAnswers?.(complete && editing ? { keep: answers.keep as StoryAnswer[], rethink: answers.rethink as StoryAnswer[] } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, complete, editing]);

  const status = timing.lastAt
    ? timing.due ? `Last checked ${shortDate(timing.lastAt)} · due now` : `Checked ${shortDate(timing.lastAt)} · next check ${inWords(timing.dueInDays)}`
    : timing.due ? 'Not checked since you bought it · due now' : `First check ${inWords(timing.dueInDays)} — or do it now`;

  const change = (next: Answers) => {
    setAnswers(next);
    storage.set(draftKey(h.slot), { ...next, addedAt: h.addedAt, since: h.storyCheck?.at ?? null, at: new Date().toISOString() } satisfies CheckDraft);
  };
  const answer = (q: CheckQuestion, a: StoryAnswer) => change({ ...answers, [q.list]: answers[q.list].map((x, j) => (j === q.i ? a : x)) });
  const stopEditing = () => { setSaved(false); storage.set(draftKey(h.slot), null); setResumed(false); setEditing(false); };
  const startOver = () => { storage.set(draftKey(h.slot), null); setResumed(false); setAnswers(blank); };

  const save = async () => {
    setBusy(true);
    try {
      await api.saveStoryCheck(h.slot, { at: new Date().toISOString(), keep: answers.keep as StoryAnswer[], rethink: answers.rethink as StoryAnswer[] });
      invalidate('portfolio');
      stopEditing();
      setSaved(true);
      toast(`Check-up saved — next one in ${Math.round(CHECK_EVERY_DAYS / 30)} months`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card tight" aria-labelledby="story-head">
      <h3 id="story-head" className="title-m">Is the story still true?</h3>
      <p className={`story-status ${timing.due ? 'due' : ''}`}>
        <Icon name="calendar" size={14} /> {status}
      </p>
      <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
        {editing
          ? `${stops.length === 1 ? 'One place to look' : `${stops.length} places to look`}, ${total} quick question${total === 1 ? '' : 's'}. “Not sure” is a fine answer.`
          : 'Look at the story, not the price. The app flags this holding when the next check is due.'}
      </p>
      {editing && resumed && (
        <p className="check-resumed">
          <span>Your answers from before are still here.</span>
          <button type="button" onClick={startOver}>Start over</button>
        </p>
      )}

      {stops.map((s) => (
        <Stop key={s.place} stop={s} report={report} answers={shown} last={last} editing={editing} compare={hasSaved && !fixing}
          onAnswer={answer} onSame={() => change(fillSame(s, answers, last))} />
      ))}

      {result && (
        <div className={`story-verdict tone-${result.tone}`} role="status">
          <b>{result.title}</b>
          <p>{result.body}</p>
        </div>
      )}

      {onAnswers ? (!complete && <p className="check-left">{answered} of {total} answered</p>) : editing ? (
        <div className="stack" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn primary block" onClick={save} disabled={!complete || busy}>
            {complete ? 'Save check-up' : `Answer all ${total} to save · ${answered} done`}
          </button>
          {hasSaved && <button className="btn ghost block" onClick={stopEditing}>Cancel</button>}
        </div>
      ) : (
        <button className="btn block" style={{ marginTop: 12 }} onClick={() => { setSaved(false); setAnswers(fixing ? last : blank); setEditing(true); }}>
          <Icon name="calendar" size={18} /> {fixing ? 'Change an answer' : 'Check again now'}
        </button>
      )}
    </section>
  );
}

function Stop({ stop, report, answers, last, editing, compare, onAnswer, onSame }: {
  stop: CheckStop; report: Report; answers: Answers; last: Answers; editing: boolean; compare: boolean;
  onAnswer: (q: CheckQuestion, a: StoryAnswer) => void; onSame: () => void;
}) {
  const { label, how } = SIGNAL_PLACES[stop.place];
  const done = stop.questions.filter((q) => answers[q.list][q.i]).length;
  const open = stop.questions.some((q) => answers[q.list][q.i] === 'unsure');
  const same = editing && compare ? sameAsLast(stop, answers, last) : [];
  return (
    <div className="check-stop" data-place={stop.place}>
      <div className="check-stop-head">
        <h4>{label}</h4>
        {editing && <span className={done === stop.questions.length ? 'good' : 'faint'}>{done === stop.questions.length ? 'Done' : `${done} of ${stop.questions.length}`}</span>}
      </div>
      {editing && <p className="check-how">{how}</p>}
      {/* After saving, only where something is left to find out. */}
      {(editing || open) && (
        <a className="check-look" href={lookUpUrl(stop.place, report)} target="_blank" rel="noopener noreferrer">
          {LOOK_UP[stop.place]} <Icon name="external" size={14} /><span className="sr-only"> (opens a web search)</span>
        </a>
      )}
      {stop.questions.map((q, n) => {
        const a = answers[q.list][q.i] ?? null;
        const before = compare ? last[q.list][q.i] : null;
        const labels = LABELS[q.list];
        return (
          <Fragment key={`${q.list}-${q.i}`}>
            {q.list !== stop.questions[n - 1]?.list && <div className="check-kind">{LIST_TITLE[q.list]}</div>}
            <div className="story-item">
              <div className="spread" style={{ gap: 10, alignItems: 'flex-start' }}>
                <p style={{ fontSize: 14, flex: 1 }}>{q.text}</p>
                {!editing && a && <span className={`chip ${CHIP[a]}`} style={{ flex: 'none' }}>{labels[a]}</span>}
              </div>
              {editing && q.also.length > 0 && <p className="check-note">Can also show up {q.also.map((p) => SIGNAL_PLACES[p].label.toLowerCase()).join(' or ')}</p>}
              {editing && before && <p className="check-note">Last time: <b className={CHIP[before]}>{labels[before]}</b></p>}
              {editing && (
                <div className="story-answers" role="radiogroup" aria-label={q.text} onKeyDown={onRadioKeys}>
                  {ORDER.map((o, j) => (
                    <button key={o} type="button" role="radio" aria-checked={a === o} tabIndex={tabStop(a, o, j === 0)}
                      className={`story-answer ${a === o ? `on-${o}` : ''}`} onClick={() => onAnswer(q, o)}>
                      {labels[o]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Fragment>
        );
      })}
      {same.length > 1 && (
        <button type="button" className="btn small check-same" onClick={onSame}>
          I looked: {same.length === stop.questions.length ? `all ${same.length}` : `the other ${same.length}`} are the same as last time
        </button>
      )}
    </div>
  );
}
