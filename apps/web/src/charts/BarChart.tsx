import { useState } from 'react';
import { domain, linear } from './scale.ts';

const W = 340;
const PAD = { t: 22, b: 22 };

/** Bars with a zero line; negative years are drawn in the warning colour. Tap a bar to read it. */
export function BarChart({ labels, values, format, height = 160, ariaLabel }: {
  labels: string[];
  values: number[];
  format: (v: number) => string;
  height?: number;
  ariaLabel: string;
}) {
  const [active, setActive] = useState(values.length - 1);
  const y = linear(domain(values, true), [height - PAD.b, PAD.t]);
  const slot = W / values.length;
  const bw = Math.min(28, slot * 0.6);
  const zero = y(0);

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel}>
      <line className="grid" x1={0} x2={W} y1={zero} y2={zero} />
      {values.map((v, i) => {
        const cx = slot * i + slot / 2;
        const top = Math.min(y(v), zero);
        const h = Math.max(2, Math.abs(y(v) - zero));
        const on = i === active;
        return (
          <g key={i} onPointerEnter={() => setActive(i)} onClick={() => setActive(i)} style={{ cursor: 'pointer' }}>
            <rect x={slot * i} y={0} width={slot} height={height} fill="transparent" />
            <rect x={cx - bw / 2} y={top} width={bw} height={h} rx={6}
              fill={v < 0 ? 'var(--bad)' : 'var(--accent)'} opacity={on ? 1 : 0.45}
              style={{ transformOrigin: `${cx}px ${zero}px`, animation: `grow 600ms var(--ease) ${i * 40}ms both`, transition: 'opacity 160ms' }} />
            {on && (
              <text className="axis" x={cx} y={v < 0 ? top + h + 12 : top - 6} textAnchor="middle" style={{ fill: 'var(--text)', fontWeight: 700 }}>
                {format(v)}
              </text>
            )}
            <text className="axis" x={cx} y={height - 4} textAnchor="middle">{labels.length > 6 ? `’${labels[i]?.slice(-2)}` : labels[i]}</text>
          </g>
        );
      })}
      <style>{'@keyframes grow{from{transform:scaleY(0)}}'}</style>
    </svg>
  );
}
