/**
 * "The bumpy road to 100×": one made-up 100-bagger's 20-year price path,
 * with the scary drops real ones have, so beginners see what holding feels like.
 *
 * The path is illustrative (not a real stock): log-linear between key points,
 * plus a small wobble that is zero at the start and the end so it ends at exactly 100×.
 */

export const ROAD_YEARS = 20;
export const STEPS_PER_YEAR = 4; // quarterly points

/** [year, value of $1] — peaks and bottoms of the example path. */
const KEYS: [number, number][] = [
  [0, 1], [1.25, 1.9], [2, 2.3], [3, 1.0], [4.25, 2.4], [5.5, 3.6], [6.25, 4.5], [7.25, 2.9],
  [8.5, 5], [10, 9], [11, 11.5], [12, 4.6], [13.5, 8], [15, 16], [16, 28], [16.75, 19],
  [18, 40], [19, 62], [20, 100],
];

/** Value of $1 at year `t` (0…20). */
export function roadMultiple(t: number): number {
  const i = Math.max(0, KEYS.findIndex(([y], k) => k < KEYS.length - 1 && t >= y && t <= KEYS[k + 1]![0]));
  const [y0, v0] = KEYS[i]!;
  const [y1, v1] = KEYS[i + 1]!;
  const f = (t - y0) / (y1 - y0);
  const base = Math.exp(Math.log(v0) + f * (Math.log(v1) - Math.log(v0)));
  return base * (1 + 0.035 * Math.sin(2 * Math.PI * 1.7 * t));
}

export interface RoadPoint { t: number; value: number }

/** The path for a stake of `stake` dollars, one point per quarter. */
export function roadPath(stake: number): RoadPoint[] {
  return Array.from({ length: ROAD_YEARS * STEPS_PER_YEAR + 1 }, (_, i) => {
    const t = i / STEPS_PER_YEAR;
    return { t, value: stake * roadMultiple(t) };
  });
}

export interface Drop {
  peak: RoadPoint;
  bottom: RoadPoint;
  /** When the price got back above the old peak (undefined if it never did). */
  recovered?: RoadPoint;
  /** How far it fell, as a positive percentage (57 = −57%). */
  fallPct: number;
}

/** Falls of at least `minFallPct` from a high, and when they recovered. */
export function findDrops(path: RoadPoint[], minFallPct = 25): Drop[] {
  const drops: Drop[] = [];
  let peak = path[0]!;
  let bottom: RoadPoint | null = null;
  for (const p of path) {
    if (bottom) {
      if (p.value < bottom.value) bottom = p;
      if (p.value >= peak.value) {
        drops.push({ peak, bottom, recovered: p, fallPct: (1 - bottom.value / peak.value) * 100 });
        bottom = null;
        peak = p;
      }
      continue;
    }
    if (p.value >= peak.value) peak = p;
    else if (p.value <= peak.value * (1 - minFallPct / 100)) bottom = p;
  }
  if (bottom) drops.push({ peak, bottom, fallPct: (1 - bottom.value / peak.value) * 100 });
  return drops;
}

export type RoadChoice = 'held' | 'panic' | 'early';

export interface RoadOutcome {
  choice: RoadChoice;
  /** Where you sold (undefined when you held to the end). */
  soldAt?: RoadPoint;
  /** What you walk away with. */
  value: number;
  /** What holding to the end would have given. */
  heldValue: number;
}

/**
 * - held: kept it all 20 years.
 * - panic: sold at the bottom of the first drop of 40% or more.
 * - early: took the profit the first time it doubled.
 */
export function roadOutcome(path: RoadPoint[], choice: RoadChoice): RoadOutcome {
  const end = path[path.length - 1]!;
  const stake = path[0]!.value;
  let soldAt: RoadPoint | undefined;
  if (choice === 'panic') soldAt = findDrops(path).find((d) => d.fallPct >= 40)?.bottom;
  if (choice === 'early') soldAt = path.find((p) => p.value >= stake * 2);
  return { choice, soldAt, value: soldAt?.value ?? end.value, heldValue: end.value };
}

/** "3 yrs", "1¼ yrs", "9 months" — quarter-precision durations in plain words. */
export function yearsLabel(years: number): string {
  if (years < 1) return `${Math.round(years * 12)} months`;
  const whole = Math.floor(years);
  const frac = ['', '¼', '½', '¾'][Math.round((years - whole) * 4) % 4];
  return `${whole}${frac} ${whole === 1 && !frac ? 'yr' : 'yrs'}`;
}
