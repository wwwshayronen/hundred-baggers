import { useMemo, useState, type PointerEvent } from 'react';
import { href } from '../../app/router.ts';
import { smoothPath } from '../../charts/scale.ts';
import { findDrops, roadOutcome, roadPath, yearsLabel, type RoadChoice, type RoadPoint } from '../../lib/bumpyRoad.ts';
import { money } from '../../lib/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Segmented } from '../../ui/Segmented.tsx';

const W = 340;
const H = 190;
const PAD = { l: 36, r: 6, t: 22, b: 22 };

const yr = (t: number) => (t === 0 ? 'Now' : `Year ${Number.isInteger(t) ? t : t.toFixed(2).replace(/0$/, '')}`);

/**
 * One made-up 100-bagger's 20 years, drawn on a "times your money" scale so the
 * early drops are as visible as the late ones. Lets the reader try selling early.
 */
export function BumpyRoad({ stake }: { stake: number }) {
  const path = useMemo(() => roadPath(stake), [stake]);
  const drops = useMemo(() => findDrops(path), [path]);
  const [choice, setChoice] = useState<RoadChoice>('held');
  const [hover, setHover] = useState<number | null>(null);
  const outcome = roadOutcome(path, choice);
  const worst = Math.max(...drops.map((d) => d.fallPct));
  const longest = Math.max(...drops.map((d) => (d.recovered ? d.recovered.t - d.peak.t : 0)));

  const lo = Math.log(Math.min(...path.map((p) => p.value)) * 0.8);
  const hi = Math.log(Math.max(...path.map((p) => p.value)) * 1.1);
  const x = (t: number) => PAD.l + (t / 20) * (W - PAD.l - PAD.r);
  const y = (v: number) => H - PAD.b - ((Math.log(v) - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const pts = (ps: RoadPoint[]) => ps.map((p) => [x(p.t), y(p.value)] as [number, number]);
  const soldIdx = outcome.soldAt ? path.indexOf(outcome.soldAt) : -1;
  const kept = soldIdx >= 0 ? path.slice(0, soldIdx + 1) : path;
  const after = soldIdx >= 0 ? path.slice(soldIdx) : [];

  const shown = hover !== null ? path[hover]! : outcome.soldAt ?? path[path.length - 1]!;
  const isSale = hover === null && !!outcome.soldAt;
  const high = Math.max(...path.slice(0, path.indexOf(shown) + 1).map((p) => p.value));
  const offHigh = (1 - shown.value / high) * 100;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((rel - PAD.l) / (W - PAD.l - PAD.r)) * (path.length - 1));
    setHover(Math.max(0, Math.min(path.length - 1, i)));
  };

  return (
    <section className="card stack road" data-spot="road" style={{ gap: 14 }} aria-labelledby="road-title">
      <div>
        <h2 className="title-m" id="road-title">The bumpy road to 100×</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
          A made-up example, shaped like real ones: {money(stake)} in one future 100-bagger. It ends at{' '}
          <b style={{ color: 'var(--text)' }} className="num">{money(stake * 100)}</b> — but look at the ride.
        </p>
      </div>

      <div>
        <div className="spread" style={{ alignItems: 'baseline', minHeight: 40 }} aria-live="polite">
          <div>
            <div className="faint" style={{ fontSize: 12 }}>{isSale ? `You sold · ${yr(shown.t)}` : yr(shown.t)}</div>
            <div className="num" style={{ fontWeight: 700, fontSize: 17 }}>{money(shown.value)}</div>
          </div>
          <div className={`num ${offHigh >= 25 ? 'bad' : 'faint'}`} style={{ fontSize: 12, textAlign: 'right' }}>
            {offHigh >= 1 ? `−${offHigh.toFixed(0)}% from its high` : 'At its high'}
          </div>
        </div>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" style={{ touchAction: 'pan-y' }}
          aria-label={`Example 100-bagger: ${money(stake)} grows to ${money(stake * 100)} over 20 years, with ${drops.length} drops of ${Math.round(Math.min(...drops.map((d) => d.fallPct)))}% to ${Math.round(worst)}% along the way.`}
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
          {drops.map((d, i) => (
            <g key={i}>
              <rect x={x(d.peak.t)} width={x(d.recovered?.t ?? 20) - x(d.peak.t)} y={PAD.t} height={H - PAD.t - PAD.b}
                fill="var(--bad-soft)" rx={4} />
              <text className="axis road-drop" x={(x(d.peak.t) + x(d.recovered?.t ?? 20)) / 2} y={PAD.t - 6} textAnchor="middle">
                −{Math.round(d.fallPct)}%
              </text>
            </g>
          ))}
          {[1, 10, 100].map((m) => (
            <g key={m}>
              <line className="grid" x1={PAD.l} x2={W} y1={y(stake * m)} y2={y(stake * m)} />
              <text className="axis" x={PAD.l - 6} y={y(stake * m) + 3} textAnchor="end">{money(stake * m)}</text>
            </g>
          ))}
          <path className="line draw" d={smoothPath(pts(kept))} stroke="var(--good)" />
          {after.length > 1 && (
            <path className="line" d={smoothPath(pts(after))} stroke="var(--faint)" strokeDasharray="4 5" strokeWidth={1.6} />
          )}
          {outcome.soldAt && (
            <g>
              <circle cx={x(outcome.soldAt.t)} cy={y(outcome.soldAt.value)} r={5} fill="var(--bg)" stroke="var(--ok)" strokeWidth={2.4} />
              <text className="axis road-sold" x={x(outcome.soldAt.t) + 8} y={y(outcome.soldAt.value) - 9}>You sold</text>
            </g>
          )}
          {hover !== null && (
            <g>
              <line x1={x(shown.t)} x2={x(shown.t)} y1={PAD.t} y2={H - PAD.b} stroke="var(--muted)" strokeWidth={1} />
              <circle cx={x(shown.t)} cy={y(shown.value)} r={4} fill="var(--bg)" stroke="var(--good)" strokeWidth={2} />
            </g>
          )}
          {[0, 5, 10, 15, 20].map((t) => (
            <text key={t} className="axis" x={x(t)} y={H - 4} textAnchor={t === 0 ? 'start' : t === 20 ? 'end' : 'middle'}>
              {t === 0 ? 'Now' : `Yr ${t}`}
            </text>
          ))}
        </svg>
        <p className="chart-tip" style={{ marginTop: 8 }}>
          Red bands are the drops, from the old high until the price got back above it. Drag across to see any moment.
        </p>
      </div>

      <div className="road-stats">
        <div><div className="num title-m">{drops.length}</div><div className="faint">big drops</div></div>
        <div><div className="num title-m bad">−{Math.round(worst)}%</div><div className="faint">worst fall</div></div>
        <div><div className="num title-m">{yearsLabel(longest)}</div><div className="faint">longest wait to recover</div></div>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600 }}>What would you have done?</h3>
        <Segmented label="What would you have done?" value={choice} onChange={setChoice} options={[
          { value: 'held', label: 'Held on' },
          { value: 'panic', label: 'Sold in a crash' },
          { value: 'early', label: 'Sold at 2×' },
        ]} />
        <RoadVerdict choice={choice} soldAt={outcome.soldAt} value={outcome.value} heldValue={outcome.heldValue} stake={stake} drops={drops.length} />
      </div>

      <p className="muted" style={{ fontSize: 13 }}>
        <b style={{ color: 'var(--text)' }}>What helps you hold:</b> write down why you bought it, then check whether that story is
        still true — not the daily price. A falling price alone isn’t a reason to sell.
      </p>
      <a className="btn ghost small" href={href({ name: 'learn', term: 'drawdown' })} style={{ alignSelf: 'flex-start' }}>
        <Icon name="book" size={16} />What’s a drawdown?
      </a>
    </section>
  );
}

function RoadVerdict({ choice, soldAt, value, heldValue, stake, drops }: {
  choice: RoadChoice; soldAt?: RoadPoint; value: number; heldValue: number; stake: number; drops: number;
}) {
  const b = (s: string) => <b style={{ color: 'var(--text)' }} className="num">{s}</b>;
  let tone: 'good' | 'ok' | 'bad' = 'good';
  let body;
  if (choice === 'held' || !soldAt) {
    body = <>You’d have {b(money(value))} — {b(`${Math.round(value / stake)}×`)} your money. The price paid you for sitting through {drops} drops that each felt like the end.</>;
  } else if (choice === 'panic') {
    tone = 'bad';
    body = <>You sold in year {soldAt.t} for {b(money(value))}, right at the bottom. Holding on, the same {money(stake)} became {b(money(heldValue))}. Selling in a crash locks in the loss and misses the recovery.</>;
  } else {
    tone = 'ok';
    body = <>You doubled your money in {yearsLabel(soldAt.t)} — {b(money(value))}. Nice, but holding would have made {b(money(heldValue))}: about {b(`${Math.round(heldValue / value)}×`)} more. 100-baggers make most of their gain late.</>;
  }
  return <p className={`road-verdict ${tone}`} aria-live="polite">{body}</p>;
}
