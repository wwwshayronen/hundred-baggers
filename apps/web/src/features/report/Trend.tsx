import type { MetricTrend } from '../../lib/trend.ts';

/** A small arrow (or zig-zag for bumpy) that matches the trend's direction. */
function TrendMark({ trend, size = 14 }: { trend: MetricTrend; size?: number }) {
  const d = trend.shape === 'bumpy' ? 'M2 10l3-4 3 3 3-5 3 4'
    : trend.direction === 'flat' ? 'M2 8h11m-3-3 3 3-3 3'
    : trend.direction === 'up' ? 'M3 12 12 4m-6 0h6v6'
    : 'M3 4l9 8m-6 0h6V6';
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={d} />
    </svg>
  );
}

/** "↗ Up every year" — a few words on a metric tile, coloured by whether the move is good news. */
export function TrendTag({ trend }: { trend: MetricTrend }) {
  return (
    <span className="trend-tag" data-tone={trend.tone}>
      <TrendMark trend={trend} size={13} />
      {trend.short}
    </span>
  );
}

const toneWord = (t: MetricTrend) =>
  t.tone === 'good' ? 'Good sign' : t.tone === 'bad' ? 'Worth watching' : t.direction === 'flat' ? 'Steady' : 'Mixed';

/** The ⓘ sheet's "Which way is it heading?" block: the move in words, then what it means. */
export function TrendCard({ trend }: { trend: MetricTrend }) {
  return (
    <div className="trend-card" data-tone={trend.tone}>
      <div className="spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <div className="title-m">Which way is it heading?</div>
        <span className="trend-tag" data-tone={trend.tone}>
          <TrendMark trend={trend} size={13} />
          {toneWord(trend)}
        </span>
      </div>
      <p className="trend-sentence">{trend.sentence}</p>
      <p className="body">{trend.meaning}</p>
    </div>
  );
}
