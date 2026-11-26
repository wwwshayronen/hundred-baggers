import { OUTCOMES, STOCKS, adjustMix, portfolioMultiple, type Scenario } from '../../lib/simulation.ts';

/** Steppers for how the 10 stocks end up; "went nowhere" absorbs the rest so the total stays 10. */
export function ScenarioEditor({ scenario, onChange }: { scenario: Scenario; onChange: (s: Scenario) => void }) {
  const m20 = portfolioMultiple(scenario.mix, 20);
  return (
    <div className="stack" style={{ gap: 4 }}>
      <p className="muted" style={{ fontSize: 13, marginBottom: 6 }}>
        After 20 years, how do your {STOCKS} stocks end up in the {scenario.name.toLowerCase()}?
      </p>
      {OUTCOMES.map((o) => {
        const n = scenario.mix[o.key];
        const auto = o.key === 'flat';
        return (
          <div key={o.key} className="spread" style={{ minHeight: 48, borderBottom: '1px solid var(--line)' }}>
            <div>
              <div style={{ fontWeight: 600 }}>{o.label}</div>
              <div className="faint" style={{ fontSize: 12 }}>{auto ? 'Fills the rest automatically' : `$1,000 → $${(1000 * o.multiple).toLocaleString('en-US')}`}</div>
            </div>
            <div className="stepper">
              {!auto && (
                <button aria-label={`Fewer ${o.label}`} disabled={n === 0} onClick={() => onChange({ ...scenario, mix: adjustMix(scenario.mix, o.key, -1) })}>−</button>
              )}
              <output className="num" aria-live="polite">{n}</output>
              {!auto && (
                <button aria-label={`More ${o.label}`} disabled={scenario.mix.flat === 0} onClick={() => onChange({ ...scenario, mix: adjustMix(scenario.mix, o.key, 1) })}>+</button>
              )}
            </div>
          </div>
        );
      })}
      <p style={{ fontSize: 13, marginTop: 10 }} className="muted">
        Result: the whole portfolio grows <b style={{ color: 'var(--text)' }}>{m20.toFixed(1)}×</b> in 20 years from the stocks alone.
      </p>
    </div>
  );
}
