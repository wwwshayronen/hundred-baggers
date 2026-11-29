import { useId, useState, type PointerEvent } from 'react';
import { domain, linear, smoothPath, tickIndexes } from './scale.ts';

export interface LineSeries {
  name: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

interface Props {
  labels: string[];
  series: LineSeries[];
  format: (v: number) => string;
  area?: boolean;
  height?: number;
  /** Draw a vertical marker at this label index (e.g. "10 years"). */
  marker?: { index: number; label: string };
  ariaLabel: string;
}

const W = 340;
const PAD = { l: 4, r: 4, t: 10, b: 22 };

/** Line/area chart with touch scrubbing. Values are shown in the legend row. */
export function LineChart({ labels, series, format, area = false, height = 170, marker, ariaLabel }: Props) {
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values);
  const y = linear(domain(all, false), [height - PAD.b, PAD.t]);
  const x = (i: number) => PAD.l + (i / Math.max(labels.length - 1, 1)) * (W - PAD.l - PAD.r);
  const idx = hover ?? labels.length - 1;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((rel - PAD.l) / (W - PAD.l - PAD.r)) * (labels.length - 1));
    setHover(Math.max(0, Math.min(labels.length - 1, i)));
  };

  return (
    <div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 14, marginBottom: 8, minHeight: 36 }}>
        {series.map((s) => (
          <div key={s.name} style={{ fontSize: 12 }} data-legend-name={s.name} data-legend-value={format(s.values[idx] ?? 0)} data-legend-color={s.color}>
            <div className="row" style={{ gap: 6, color: 'var(--muted)' }}>
              <span className="dot" style={{ color: s.color }} />{s.name}
            </div>
            <div className="num" style={{ fontWeight: 700, fontSize: 15 }}>{format(s.values[idx] ?? 0)}</div>
          </div>
        ))}
        <div className="faint" style={{ marginLeft: 'auto', fontSize: 12, alignSelf: 'flex-end' }}>{labels[idx]}</div>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel}
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} style={{ touchAction: 'pan-y' }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`${gid}-g${i}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} className="grid" x1={0} x2={W} y1={PAD.t + f * (height - PAD.t - PAD.b)} y2={PAD.t + f * (height - PAD.t - PAD.b)} />
        ))}
        {marker && (
          <g>
            <line x1={x(marker.index)} x2={x(marker.index)} y1={PAD.t} y2={height - PAD.b} stroke="var(--line-strong)" strokeDasharray="3 4" />
            <text className="axis" x={x(marker.index) + 4} y={PAD.t + 8}>{marker.label}</text>
          </g>
        )}
        {series.map((s, i) => {
          const pts = s.values.map((v, j) => [x(j), y(v)] as [number, number]);
          const d = smoothPath(pts);
          return (
            <g key={s.name}>
              {area && <path d={`${d} L${x(s.values.length - 1)},${height - PAD.b} L${x(0)},${height - PAD.b} Z`} fill={`url(#${gid}-g${i})`} />}
              <path className="line draw" d={d} stroke={s.color} strokeDasharray={s.dashed ? '5 5' : undefined}
                style={s.dashed ? { animation: 'none', strokeDashoffset: 0 } : undefined} />
            </g>
          );
        })}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={height - PAD.b} stroke="var(--muted)" strokeWidth={1} />
            {series.map((s) => (
              <circle key={s.name} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r={4} fill="var(--bg)" stroke={s.color} strokeWidth={2} />
            ))}
          </g>
        )}
        {tickIndexes(labels.length).map((i) => (
          <text key={i} className="axis" x={x(i)} y={height - 4}
            textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}>{labels[i]}</text>
        ))}
      </svg>
    </div>
  );
}
