import { api, useResource } from '../../api/index.ts';
import { href } from '../../app/router.ts';
import { VERDICT_SHORT, VERDICT_TONE, tipName, todayTipAnswer } from '../../lib/yourTips.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlainWordsProvider, WordedText } from '../../ui/PlainWords.tsx';

/**
 * Today: "Claude answered your tip on Zephyr Hydrogen" — the newest answer you haven't opened yet.
 * Gone once you open it (then it lives in Your tips). Nothing while loading or if tips can't load: Today never waits on it.
 */
export function TipAnswerToday() {
  const { data: tips } = useResource('tips', api.tips);
  const next = tips ? todayTipAnswer(tips) : null;
  if (!next) return null;
  const { tip, more } = next;
  const a = tip.answer!;
  const tone = VERDICT_TONE[a.verdict];
  return (
    <PlainWordsProvider reportId={a.reportId} ticker={a.ticker} where={`Claude’s answer on ${tipName(tip)}`}>
    <section className="card rise today-tip-answer" aria-labelledby="today-tip-answer">
      <div className="spread" style={{ marginBottom: 6 }}>
        <span className="eyebrow" style={{ color: 'var(--accent)' }}>Your tip · answered</span>
        <span className={`chip ${tone}`} style={{ padding: '2px 10px', fontSize: 12, whiteSpace: 'nowrap' }}>{VERDICT_SHORT[a.verdict]}</span>
      </div>
      <h2 id="today-tip-answer" className="title-m" style={{ marginBottom: 8 }}>Claude answered your tip on {tipName(tip)}</h2>
      <WordedText text={a.answer} />
      <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <a href={href({ name: 'tips', key: tip.key })} className="btn small primary">Read the answer <Icon name="chevron" size={16} /></a>
        {more > 0 && <a href={href({ name: 'tips' })} className="btn small ghost">{more} more answer{more > 1 ? 's' : ''}</a>}
      </div>
    </section>
    </PlainWordsProvider>
  );
}
