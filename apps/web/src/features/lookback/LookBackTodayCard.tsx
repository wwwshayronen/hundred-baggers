import { useDemo } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { CARD_REST_DAYS, lookBackCard, offerLookBack } from '../../lib/lookBack.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { snoozeLookBack, useLookBack, useLookBackSnooze } from './useLookBack.ts';

/**
 * Today's "Look back on your calls" card — only when some of your calls are a month old, and at most every two weeks
 * (after a look-back or a "Not now"). The look-back itself is always one tap away in History.
 */
export function LookBackTodayCard() {
  const demo = useDemo();
  const toast = useToast();
  const look = useLookBack();
  const snoozedAt = useLookBackSnooze();
  if (!look || !offerLookBack({ due: look.due.length, log: look.log, snoozedAt })) return null;
  const { body, meta } = lookBackCard(look.round, look.due.length);

  return (
    <section className="card rise lookback-card" aria-labelledby="lookback-card-title">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="next-lesson-icon" aria-hidden="true"><Icon name="calendar" size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>Look back on your calls</div>
          <h2 id="lookback-card-title" className="title-m" style={{ marginTop: 2 }}>{look.due.length === 1 ? 'Would you make the same call today?' : 'Would you make the same calls today?'}</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{body}</p>
        </div>
      </div>
      <p className="faint next-lesson-meta">{meta}</p>
      <div className="row" style={{ gap: 8 }}>
        <a className="btn primary" style={{ flex: 1 }} href={href({ name: 'lookback' })}>Look back now</a>
        <button
          type="button"
          className="btn ghost"
          onClick={() => { snoozeLookBack(demo); toast(`OK — we’ll ask again in ${CARD_REST_DAYS / 7} weeks · it’s always in History`); }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
