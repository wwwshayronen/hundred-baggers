import { useState } from 'react';
import type { Report, StoryAnswer } from '@hb/shared';
import { api, invalidate } from '../../api/index.ts';
import type { PortfolioItem } from '../../api/types.ts';
import { CHECK_EVERY_DAYS, KEEP_LABELS, RETHINK_LABELS, checkTiming, inWords, startingAnswers, verdict } from '../../lib/storyCheck.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

const ORDER: StoryAnswer[] = ['good', 'unsure', 'bad'];
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });

/**
 * "Is the story still true?" — the research's two lists turned into a short
 * quarterly check-up: answer each point, see what it adds up to, and the app
 * reminds you when the next one is due.
 */
export function StoryCheckCard({ holding: h, report }: { holding: PortfolioItem; report: Report }) {
  const timing = checkTiming(h);
  const start = startingAnswers(h.storyCheck, report.mustGoRight.length, report.killSwitches.length);
  const hasSaved = !!h.storyCheck && start.keep.concat(start.rethink).every((a) => a !== null);
  const [editing, setEditing] = useState(timing.due || !hasSaved);
  const [keep, setKeep] = useState(start.keep);
  const [rethink, setRethink] = useState(start.rethink);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const total = keep.length + rethink.length;
  const answered = [...keep, ...rethink].filter((a) => a !== null).length;
  const complete = answered === total;
  const result = complete ? verdict({ keep: keep as StoryAnswer[], rethink: rethink as StoryAnswer[] }) : null;

  const status = timing.lastAt
    ? timing.due ? `Last checked ${shortDate(timing.lastAt)} · due now` : `Checked ${shortDate(timing.lastAt)} · next check ${inWords(timing.dueInDays)}`
    : timing.due ? 'Not checked since you bought it · due now' : `First check ${inWords(timing.dueInDays)} — or do it now`;

  const save = async () => {
    setBusy(true);
    try {
      await api.saveStoryCheck(h.slot, { at: new Date().toISOString(), keep: keep as StoryAnswer[], rethink: rethink as StoryAnswer[] });
      invalidate('portfolio');
      setEditing(false);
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
          ? 'Every few months — not every day — answer these from the company’s latest results and news.'
          : 'Look at the story, not the price. The app flags this holding when the next check is due.'}
      </p>

      <StoryList title="Needs to keep happening" items={report.mustGoRight} answers={keep} labels={KEEP_LABELS} editing={editing}
        onAnswer={(i, a) => setKeep((xs) => xs.map((x, j) => (j === i ? a : x)))} />
      <StoryList title="Rethink if this happens" items={report.killSwitches} answers={rethink} labels={RETHINK_LABELS} editing={editing}
        onAnswer={(i, a) => setRethink((xs) => xs.map((x, j) => (j === i ? a : x)))} />

      {result && (
        <div className={`story-verdict tone-${result.tone}`} role="status">
          <b>{result.title}</b>
          <p>{result.body}</p>
        </div>
      )}

      {editing ? (
        <div className="stack" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn primary block" onClick={save} disabled={!complete || busy}>
            {complete ? 'Save check-up' : `Answer all ${total} to save · ${answered} done`}
          </button>
          {hasSaved && (
            <button className="btn ghost block" onClick={() => { setKeep(start.keep); setRethink(start.rethink); setEditing(false); }}>Cancel</button>
          )}
        </div>
      ) : (
        <button className="btn block" style={{ marginTop: 12 }} onClick={() => setEditing(true)}>
          <Icon name="calendar" size={18} /> Check again now
        </button>
      )}
    </section>
  );
}

function StoryList({ title, items, answers, labels, editing, onAnswer }: {
  title: string; items: string[]; answers: (StoryAnswer | null)[]; labels: Record<StoryAnswer, string>;
  editing: boolean; onAnswer: (i: number, a: StoryAnswer) => void;
}) {
  if (!items.length) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <div className="faint" style={{ fontSize: 12, fontWeight: 600 }}>{title}</div>
      {items.map((t, i) => {
        const a = answers[i] ?? null;
        return (
          <div key={i} className="story-item">
            <div className="spread" style={{ gap: 10, alignItems: 'flex-start' }}>
              <p style={{ fontSize: 14, flex: 1 }}>{t}</p>
              {!editing && a && <span className={`chip ${a === 'good' ? 'good' : a === 'unsure' ? 'ok' : 'bad'}`} style={{ flex: 'none' }}>{labels[a]}</span>}
            </div>
            {editing && (
              <div className="story-answers" role="radiogroup" aria-label={t}>
                {ORDER.map((o) => (
                  <button key={o} type="button" role="radio" aria-checked={a === o}
                    className={`story-answer ${a === o ? `on-${o}` : ''}`} onClick={() => onAnswer(i, o)}>
                    {labels[o]}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
