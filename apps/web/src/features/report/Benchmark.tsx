import type { Metric } from '@hb/shared';
import { BENCHMARKS, offScale, scalePos, scaleZones } from '../../lib/benchmark.ts';
import { formatValue, gradeLabel } from '../../lib/format.ts';

/** "How it measures up": a Weak / Okay / Strong ruler with this company's marker, and the plain rules. */
export function Benchmark({ metric, ticker }: { metric: Metric; ticker: string }) {
  const b = BENCHMARKS[metric.key];
  const s = b.scale;
  const v = metric.value;
  const value = formatValue(v, metric.unit);
  const where = v === null ? null : s ? scalePos(s, v) : null;
  const off = v !== null && s ? offScale(s, v) : null;

  return (
    <div className="bench">
      <div className="title-m">How it measures up</div>
      {s && where !== null && (
        <div className="bench-ruler" role="img"
          aria-label={`Scale from weaker to stronger: ${ticker} is at ${value}, in the ${gradeLabel[metric.grade]} zone.`}>
          <div className="bench-marker" style={{ left: `${where * 100}%` }}>
            <span className={`bench-flag ${metric.grade}`} data-edge={where < 0.15 ? 'start' : where > 0.85 ? 'end' : undefined}>
              {off === 'low' ? '← ' : ''}{ticker} {value}{off === 'high' ? ' →' : ''}
            </span>
            <span className="bench-pin" />
          </div>
          <div className="bench-track" aria-hidden="true">
            {scaleZones(s).map((z) => (
              <span key={z.grade} className={`bench-zone ${z.grade}`} style={{ left: `${z.from * 100}%`, width: `${(z.to - z.from) * 100}%` }} />
            ))}
          </div>
          <div className="bench-ticks" aria-hidden="true">
            <span style={{ left: `${scalePos(s, s.okAt) * 100}%` }}>{s.okLabel}</span>
            <span style={{ left: `${scalePos(s, s.goodAt) * 100}%` }}>{s.goodLabel}</span>
          </div>
          <div className="bench-ends" aria-hidden="true">
            <span>{s.better === 'up' ? 'Weaker' : 'Stronger'}</span>
            <span>{s.better === 'up' ? 'Stronger' : 'Weaker'}</span>
          </div>
        </div>
      )}
      <ul className="bench-bands">
        {b.bands.map((x) => {
          const here = x.grade === metric.grade;
          return (
            <li key={x.grade} className={here ? `here ${x.grade}` : undefined}>
              <span className={`bench-dot ${x.grade}`} aria-hidden="true" />
              <span className="bench-grade">{gradeLabel[x.grade]}</span>
              <span className="bench-text">{x.text}</span>
              {here && <span className="bench-you">{ticker}</span>}
            </li>
          );
        })}
      </ul>
      <p className="faint" style={{ fontSize: 12 }}>Rules of thumb for small companies that could grow 100× — not hard lines.</p>
    </div>
  );
}
