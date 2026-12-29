import { useMemo, useState } from 'react';
import { ChartCard } from '../../charts/ChartCard.tsx';
import { LineChart } from '../../charts/LineChart.tsx';
import { money } from '../../lib/format.ts';
import {
  DEFAULT_INPUTS, hasDefaultScenarios, hasOldDefaults, indexScore, isOrdered, mixWords, portfolioMultiple, runSimulation, simulatePath,
  sortScenarios, tryUpdateScenario, verdict, withoutHundredBaggers, type ScenarioId, type SimInputs,
} from '../../lib/simulation.ts';
import { useToast } from '../../ui/Toast.tsx';
import { storage } from '../../lib/storage.ts';
import { Segmented } from '../../ui/Segmented.tsx';
import { useSpotlight } from '../../ui/spotlight.ts';
import { BumpyRoad } from './BumpyRoad.tsx';
import { ScenarioEditor } from './ScenarioEditor.tsx';
import { YourTen } from './YourTen.tsx';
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
  // Saved only when you change something, so untouched examples can improve later without touching your numbers.
  const set = (patch: Partial<SimInputs>) => {
    const next = { ...inputs, ...patch };
    setInputs(next);
    storage.set('hb.sim', next);
  };
  const [keptOld, setKeptOld] = useState(() => storage.get('hb.sim.keep-old', false));
  const [shapeOpen, setShapeOpen] = useState(() => !hasDefaultScenarios(inputs.scenarios) && !hasOldDefaults(inputs.scenarios));
  const offerNew = !keptOld && hasOldDefaults(inputs.scenarios);

  const { results, benchmark } = useMemo(() => runSimulation(inputs), [inputs]);
  const stake = inputs.start >= 100 ? inputs.start / 10 : 1000;
  const years = Number(horizon);
  const labels = Array.from({ length: years + 1 }, (_, i) => (i === 0 ? 'Now' : `Yr ${i}`));
  const contributed = benchmark.contributed[years]!;
  const scenario = inputs.scenarios.find((s) => s.id === editing)!;
  const indexValue = benchmark.values[years]!;
  const cases = results.map((r) => {
    const value = r.path.values[years]!;
    const plain = withoutHundredBaggers(r.scenario.mix);
    return {
      ...r, value,
      verdict: verdict(value, contributed, indexValue),
      without100: plain && simulatePath((t) => portfolioMultiple(plain, t), inputs.start, inputs.monthly).values[years]!,
    };
  });
  const score = indexScore(cases.map((c) => c.verdict), indexValue, cases.map((c) => c.value));

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">Simulator</div>
          <h1 className="title-xl">What could my 10 become?</h1>
        </div>
      </header>

      <YourTen stake={stake} indexPct={inputs.benchmarkPct} />

      <header className="ten-next">
        <h2 className="title-m">Three made-up endings</h2>
        <p className="muted">Not your stocks: ten invented ones, to show how a whole portfolio can turn out.</p>
      </header>

      <Segmented label="Time horizon" value={horizon} onChange={setHorizon} options={[
        { value: '10', label: 'In 10 years' },
        { value: '20', label: 'In 20 years' },
      ]} />

      {offerNew && (
        <section className="card tight stack sim-offer" aria-labelledby="sim-offer-title">
          <div>
            <h2 id="sim-offer-title">We made the examples more honest</h2>
            <p className="muted">Your three cases are our old examples, and they were too rosy. In the new ones the worst case loses money and the mediocre case trails an index fund.</p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn primary small" onClick={() => { set({ scenarios: DEFAULT_INPUTS.scenarios }); toast('New examples are in. Your amounts didn’t change.'); }}>Use the new ones</button>
            <button className="btn ghost small" onClick={() => { setKeptOld(true); storage.set('hb.sim.keep-old', true); }}>Keep mine</button>
          </div>
        </section>
      )}

      <div className="stack" style={{ gap: 10 }}>
        {contributed > 0 ? (
          <p className="muted" style={{ fontSize: 14 }}>
            You put in <b style={{ color: 'var(--text)' }} className="num">{money(contributed)}</b> over {years} years. Here is what it could become, next to simply buying an index fund:
          </p>
        ) : (
          <p className="card tight muted" style={{ fontSize: 14 }}>Add a starting or monthly amount under <b style={{ color: 'var(--text)' }}>Your money</b> to see what could happen to it.</p>
        )}
        {cases.map((c) => (
          <section key={c.scenario.id} className="card tight rise sim-case" data-case={c.scenario.id} aria-label={c.scenario.name}>
            <div className="spread" style={{ alignItems: 'flex-start' }}>
              <div className="row" style={{ gap: 10 }}>
                <span className="dot" style={{ color: COLORS[c.scenario.id], width: 10, height: 10 }} />
                <h2>{c.scenario.name}</h2>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="num title-l">{money(c.value)}</div>
                {contributed > 0 && <div className="faint num" style={{ fontSize: 12 }}>{(c.value / contributed).toFixed(1)}× what you put in</div>}
              </div>
            </div>
            <p className="faint num sim-mix">{years < 20 ? 'On the way to: ' : ''}{mixWords(c.scenario.mix)}</p>
            {c.verdict && (
              <p className={`sim-verdict ${c.verdict.tone}`}>
                {c.verdict.text}
                {c.without100 !== null && c.verdict.kind === 'ahead' && (
                  <> If {c.scenario.mix.x100 === 1 ? 'the 100-bagger' : 'the 100-baggers'} went nowhere instead: <b className="num">{money(c.without100)}</b>.</>
                )}
              </p>
            )}
          </section>
        ))}
        <section className="card tight sim-case sim-index" data-case="index" aria-label="Index fund">
          <div className="spread" style={{ alignItems: 'flex-start' }}>
            <div className="row" style={{ gap: 10 }}>
              <span className="dot" style={{ color: 'var(--series-4)', width: 10, height: 10 }} />
              <h2>Index fund</h2>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="num title-l">{money(indexValue)}</div>
              {contributed > 0 && <div className="faint num" style={{ fontSize: 12 }}>{(indexValue / contributed).toFixed(1)}× what you put in</div>}
            </div>
          </div>
          <p className="faint sim-mix">One fund that owns hundreds of companies, so there’s nothing to pick. Growing {inputs.benchmarkPct}% a year here; real years go up and down.</p>
          {score && <p className="sim-score" aria-live="polite">{score}</p>}
        </section>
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

      {/* Folded: most people read the endings; the ones who changed them find it open. */}
      <details className="card sim-shape" open={shapeOpen} onToggle={(e) => setShapeOpen(e.currentTarget.open)}>
        <summary>
          <span><b className="title-m">Change the three endings</b><span className="faint">How many of the ten fail, and how many win</span></span>
          <Icon name="chevron" size={16} />
        </summary>
        <div className="stack" style={{ gap: 14, marginTop: 12 }}>
        <Segmented label="Scenario to edit" value={editing} onChange={setEditing}
          options={inputs.scenarios.map((s) => ({ value: s.id, label: s.name.replace(' case', '') }))} />
        <ScenarioEditor scenario={scenario} perStock={inputs.start / 10} years={years} benchmarkPct={inputs.benchmarkPct}
          onChange={(next) => {
            const r = tryUpdateScenario(inputs.scenarios, next);
            if (r.ok) set({ scenarios: r.scenarios });
            else toast(r.reason);
          }} />
        {!hasDefaultScenarios(inputs.scenarios) && (
          <button className="btn ghost small" onClick={() => { set({ scenarios: DEFAULT_INPUTS.scenarios }); toast('Back to the example scenarios. Your amounts didn’t change.'); }}>Back to the example scenarios</button>
        )}
        </div>
      </details>

      <BumpyRoad stake={stake} />

      <section className="card tight">
        <p className="muted" style={{ fontSize: 13 }}>
          <b style={{ color: 'var(--text)' }}>Why one winner matters:</b> with 10 equal stocks, a single 100-bagger alone makes the whole
          portfolio 10× — even if every other stock goes to zero. But they’re very rare, so don’t count on one.
        </p>
        <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
          <b style={{ color: 'var(--text)' }}>How this is worked out:</b> each month’s money is split evenly across 10 stocks with the same odds as
          your first money, because nobody knows in advance which will win. Stocks grow smoothly here; real ones don’t. Taxes, fees and rising
          prices aren’t counted. This is a what-if tool, not a forecast.
        </p>
      </section>
    </main>
  );
}
