/** Circular 0–10 score, coloured by strength. */
export function ScoreRing({ score, label = '100× fit', size = 76 }: { score: number; label?: string; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 7 ? 'var(--good)' : score >= 5 ? 'var(--ok)' : 'var(--bad)';
  return (
    <div className="score" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${score} out of 10`}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 10)}
          style={{ transition: 'stroke-dashoffset 900ms var(--ease)' }} />
      </svg>
      <div className="score-value"><div><b className="num">{score.toFixed(1)}</b><small>{label}</small></div></div>
    </div>
  );
}
