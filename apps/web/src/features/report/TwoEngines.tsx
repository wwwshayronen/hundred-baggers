import { useState } from 'react';
import type { Report } from '@hb/shared';
import { href } from '../../app/router.ts';
import {
  countsOtherYears,  GROWTH_RANGE, MULTIPLE_RANGE, YEARS_RANGE, defaultInputs, engineVerdict, progressTo100, runEngines, times, type EngineInputs,
} from '../../lib/twinEngines.ts';
import { Icon } from '../../ui/Icon.tsx';

/**
 * "How it could get to 100×" — the research's two-engine estimate, turned into dials
 * a beginner can move to see what 100× would really take.
 */
export function TwoEngines({ report }: { report: Report }) {
  const start = defaultInputs(report);
  const [i, setI] = useState<EngineInputs>(start);
  const set = (patch: Partial<EngineInputs>) => setI({ ...i, ...patch });
  const { business, valuation, total } = runEngines(i);
  const v = engineVerdict(i);
  const changed = JSON.stringify(i) !== JSON.stringify(start);
  const t = report.twinEngines;
  const fill = progressTo100(total);

  return (
    <section className="card rise stack engines" data-spot="engines" style={{ gap: 16 }} aria-labelledby="engines-title">
      <div>
        <h3 className="title-m" id="engines-title" tabIndex={-1} data-spot-focus>How it could get to 100×</h3>
        <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
          Two engines multiply each other: the business grows its profits, and investors pay more for each dollar it earns.
          Move the dials to see what 100× would take.
        </p>
      </div>

      <div className="engine">
        <div className="spread">
          <label htmlFor="eng-growth" className="engine-label"><span className="engine-num">1</span>Profits grow</label>
          <output htmlFor="eng-growth" className="num engine-value">{i.growthPct}% a year</output>
        </div>
        <input id="eng-growth" type="range" min={GROWTH_RANGE.min} max={GROWTH_RANGE.max} step={1} value={i.growthPct}
          aria-valuetext={`${i.growthPct}% a year`} onChange={(e) => set({ growthPct: Number(e.target.value) })} />
        <div className="spread">
          <label htmlFor="eng-years" className="engine-sub">For how long</label>
          <output htmlFor="eng-years" className="num engine-value small">{i.years} years</output>
        </div>
        <input id="eng-years" type="range" min={YEARS_RANGE.min} max={YEARS_RANGE.max} step={1} value={i.years}
          aria-valuetext={`${i.years} years`} onChange={(e) => set({ years: Number(e.target.value) })} />
        <p className="engine-out">Profits end up <b className="num">{times(business)}</b> bigger</p>
      </div>

      {i.multipleNow ? (
        <div className="engine">
          <div className="spread">
            <label htmlFor="eng-multiple" className="engine-label"><span className="engine-num">2</span>Price per $1 of profit</label>
            <output htmlFor="eng-multiple" className="num engine-value">{fmtX(i.multipleNow)} → {i.multipleEnd}×</output>
          </div>
          <input id="eng-multiple" type="range" min={MULTIPLE_RANGE.min} max={MULTIPLE_RANGE.max} step={1} value={i.multipleEnd}
            aria-valuetext={`Investors pay ${i.multipleEnd} times profit at the end, versus ${fmtX(i.multipleNow)} today`}
            onChange={(e) => set({ multipleEnd: Number(e.target.value) })} />
          <p className="engine-out">
            Today investors pay {fmtX(i.multipleNow)} its yearly profit. At {i.multipleEnd}× that’s{' '}
            <b className={`num ${valuation < 0.95 ? 'bad' : ''}`}>{times(valuation)}</b>
          </p>
        </div>
      ) : null}

      <div className="engine-result" aria-live="polite">
        <div className="engine-eq num">
          <span>{times(business)}</span><span className="faint">×</span><span>{times(valuation)}</span><span className="faint">=</span>
          <b className={`engine-total ${v.tone}`}>{total < 1 ? `${total.toFixed(1)}×` : `${times(total).slice(1)}×`}</b>
          <span className="faint engine-unit">your money</span>
        </div>
        <div className="engine-bar" role="img" aria-label={`${Math.round(fill * 100)}% of the way to 100× on a times-your-money scale`}>
          <span className={`engine-fill ${v.tone}`} style={{ width: `${Math.max(2, fill * 100)}%` }} />
          {[10].map((m) => <span key={m} className="engine-tick" style={{ left: `${progressTo100(m) * 100}%` }} />)}
        </div>
        <div className="engine-scale faint num"><span>1×</span><span>10×</span><span>100×</span></div>
        <div className={`road-verdict ${v.tone}`}>
          <b style={{ color: 'var(--text)' }}>{v.headline}</b> {v.detail}
        </div>
        {v.cautions.map((c) => (
          <p key={c} className="filter-hint ok">{c}</p>
        ))}
      </div>

      <details className="engine-take">
        <summary><span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>What the research estimated{t.earningsGrowthPct !== null ? ` (${t.earningsGrowthPct}% a year${t.multipleNow && t.multipleFair ? `, ${fmtX(t.multipleNow)} → ${fmtX(t.multipleFair)}` : ''})` : ''}</summary>
        <p className="body" style={{ marginTop: 8 }}>{t.explain}</p>
        {countsOtherYears(t.explain) && (
          <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>
            This text counts a different number of years than the dials, which start at {start.years}, so its totals differ. Move “For how long” to match it.
          </p>
        )}
      </details>

      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {changed && (
          <button className="btn ghost small" style={{ minHeight: 44 }} onClick={() => setI(start)}>Back to the research’s numbers</button>
        )}
        <a className="btn ghost small" style={{ minHeight: 44 }} href={href({ name: 'learn', term: 'twin-engines' })}>
          <Icon name="book" size={16} />The two engines, explained
        </a>
      </div>
      <p className="faint" style={{ fontSize: 12 }}>
        A thought experiment, not a forecast. It leaves out new shares the company issues (which shrink your slice) and dividends.
      </p>
    </section>
  );
}

const fmtX = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)}×`;
