import { useEffect, useMemo, useState } from 'react';
import { ChartCard } from '../../charts/ChartCard.tsx';
import { LineChart } from '../../charts/LineChart.tsx';
import { money, pct } from '../../lib/format.ts';
import { DEFAULT_INPUTS, isOrdered, runSimulation, sortScenarios, tryUpdateScenario, type ScenarioId, type SimInputs } from '../../lib/simulation.ts';
import { useToast } from '../../ui/Toast.tsx';
import { storage } from '../../lib/storage.ts';
import { Segmented } from '../../ui/Segmented.tsx';
import { useSpotlight } from '../../ui/spotlight.ts';
import { BumpyRoad } from './BumpyRoad.tsx';
import { ScenarioEditor } from './ScenarioEditor.tsx';
import { href } from '../../app/router.ts';
import { Icon } from '../../ui/Icon.tsx';
import { simFromPlan, simMatchesPlan } from '../../lib/moneyPlan.ts';
import { useMoneyPlan } from '../plan/planStore.ts';

const COLORS: Record<ScenarioId, string> = { worst: 'var(--bad)', mediocre: 'var(--ok)', best: 'var(--good)' };

function Slider({ id, label, value, min, max, step, format, onChange }: {
  id: string; label: string; value: number; min: number; max: number; step: number;
  format: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <div className="field">
      <div className="spread">
        <label htmlFor={id}>{label}</label>
        <span className="num" style={{ fontWeight: 700 }}>{format(value)}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function SimulateScreen({ focus }: { focus?: string[] } = {}) {
  useSpotlight(focus);
  const plan = useMoneyPlan();
  const [inputs, setInputs] = useState<SimInputs>(() => {
    const saved = storage.get<SimInputs | null>('hb.sim', null);
    // First visit with a money plan: start from your own numbers instead of made-up ones.
    if (!saved) return plan ? { ...DEFAULT_INPUTS, ...simFromPlan(plan) } : DEFAULT_INPUTS;
    return isOrdered(saved.scenarios) ? saved : sortScenarios(saved);
  });
  const toast = useToast();
  const [horizon, setHorizon] = useState<'10' | '20'>('20');
  const [editing, setEditing] = useState<ScenarioId>('mediocre');
  useEffect(() => storage.set('hb.sim', inputs), [inputs]);

  const { results, benchmark } = useMemo(() => runSimulation(inputs), [inputs]);
  const years = Number(horizon);
  const labels = Array.from({ length: years + 1 }, (_, i) => (i === 0 ? 'Now' : `Yr ${i}`));
  const contributed = benchmark.contributed[years]!;
  const set = (patch: Partial<SimInputs>) => setInputs((s) => ({ ...s, ...patch }));
  const scenario = inputs.scenarios.find((s) => s.id === editing)!;

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">Simulator</div>
          <h1 className="title-xl">What could my 10 become?</h1>
        </div>
      </header>

      <Segmented label="Time horizon" value={horizon} onChange={setHorizon} options={[
        { value: '10', label: 'In 10 years' },
        { value: '20', label: 'In 20 years' },
      ]} />

      <div className="stack" style={{ gap: 10 }}>
        {results.map((r) => {
          const v = years === 10 ? r.at10 : r.at20;
          return (
            <section key={r.scenario.id} className="card tight rise spread" style={{ borderLeft: 0 }}>
              <div className="row" style={{ gap: 12 }}>
                <span className="dot" style={{ color: COLORS[r.scenario.id], width: 10, height: 10 }} />
                <div>
                  <div style={{ fontWeight: 600 }}>{r.scenario.name}</div>
                  <div className="faint" style={{ fontSize: 12 }}>Stocks return {pct(r.cagrPct, 1)} a year</div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="num title-l">{money(v)}</div>
                <div className="faint num" style={{ fontSize: 12 }}>{(v / contributed).toFixed(1)}× what you put in</div>
              </div>
            </section>
          );
        })}
        <p className="muted" style={{ fontSize: 13 }}>
          You put in <b style={{ color: 'var(--text)' }} className="num">{money(contributed)}</b> over {years} years.
          An index fund at {inputs.benchmarkPct}% would be <b style={{ color: 'var(--text)' }} className="num">{money(benchmark.values[years]!)}</b>.
        </p>
        {years < 20 && (
          <p className="card tight muted" style={{ fontSize: 13 }}>
            Winners grow slowly, then fast. Here each one compounds steadily toward its 20-year result, so at year 10 a future
            100-bagger has usually done about <b style={{ color: 'var(--text)' }}>10×</b>. Switch to 20 years to see the full effect.
          </p>
        )}
      </div>

      <ChartCard title="Portfolio value over time" subtitle={`${money(inputs.start)} to start + ${money(inputs.monthly)}/month`}
        footnote="Drag across the chart to see any year. Big winners grow slowly at first — most of the gain comes late.">
        <LineChart
          labels={labels}
          ariaLabel="Simulated portfolio value per scenario"
          format={(v) => money(v)}
          height={200}
          marker={years === 20 ? { index: 10, label: '10 yrs' } : undefined}
          series={[
            ...results.map((r) => ({ name: r.scenario.name.replace(' case', ''), color: COLORS[r.scenario.id], values: r.path.values.slice(0, years + 1) })),
            { name: 'Index', color: 'var(--series-4)', values: benchmark.values.slice(0, years + 1), dashed: true },
          ]}
        />
      </ChartCard>

      <section className="card stack" style={{ gap: 16 }}>
        <h2 className="title-m">Your money</h2>
        {plan && simMatchesPlan(inputs, plan) && (
          <div className="sim-plan">
            <span className="chip good"><Icon name="check" size={14} strokeWidth={2.6} /> From your money plan</span>
            <a className="prebuy-link" style={{ margin: 0 }} href={href({ name: 'plan' })}>Edit plan</a>
          </div>
        )}
        {plan && !simMatchesPlan(inputs, plan) && (
          <div className="sim-plan">
            <span className="muted">Your plan: <b className="num" style={{ color: 'var(--text)' }}>{money(plan.total, { compact: false })}{plan.monthly ? ` + ${money(plan.monthly, { compact: false })}/mo` : ''}</b></span>
            <button className="btn ghost small" onClick={() => set(simFromPlan(plan))}>Use my plan</button>
          </div>
        )}
        {!plan && (
          <a className="plan-line" style={{ marginTop: 0 }} href={href({ name: 'plan' })}>
            <Icon name="shield" size={20} />
            <span style={{ flex: 1, minWidth: 0 }}><b>Use your own numbers</b><span className="faint">Make your money plan — how much for your 10 · 2 min</span></span>
            <Icon name="chevron" size={16} />
          </a>
        )}
        <div className="field">
          <label htmlFor="start">Starting amount ($)</label>
          <input id="start" className="input num" type="number" inputMode="numeric" min={0} step={1000} value={inputs.start}
            onChange={(e) => set({ start: Math.max(0, Number(e.target.value) || 0) })} />
        </div>
        <Slider id="monthly" label="Added every month" value={inputs.monthly} min={0} max={Math.max(5000, Math.ceil(inputs.monthly / 50) * 50)} step={50} format={(v) => money(v)} onChange={(monthly) => set({ monthly })} />
        <Slider id="bench" label="Index fund comparison" value={inputs.benchmarkPct} min={0} max={15} step={0.5} format={(v) => `${v}% / yr`} onChange={(benchmarkPct) => set({ benchmarkPct })} />
      </section>

      <section className="card stack" style={{ gap: 14 }}>
        <h2 className="title-m">Shape each scenario</h2>
        <Segmented label="Scenario to edit" value={editing} onChange={setEditing}
          options={inputs.scenarios.map((s) => ({ value: s.id, label: s.name.replace(' case', '') }))} />
        <ScenarioEditor scenario={scenario} perStock={inputs.start / 10} years={years}
          onChange={(next) => {
            const r = tryUpdateScenario(inputs.scenarios, next);
            if (r.ok) set({ scenarios: r.scenarios });
            else toast(r.reason);
          }} />
        <button className="btn ghost small" onClick={() => setInputs(DEFAULT_INPUTS)}>Reset to defaults</button>
      </section>

      <BumpyRoad stake={inputs.start >= 100 ? inputs.start / 10 : 1000} />

      <section className="card tight">
        <p className="muted" style={{ fontSize: 13 }}>
          <b style={{ color: 'var(--text)' }}>Why one winner matters:</b> with 10 equal stocks, a single 100-bagger alone makes the whole
          portfolio 10× — even if every other stock goes to zero. This is a what-if tool, not a forecast.
        </p>
      </section>
    </main>
  );
}
