import type { Metric, MetricKey } from '@hb/shared';
import { money, pct } from './format.ts';

/**
 * Turns a metric's yearly history into words a beginner can read without decoding a sparkline:
 * which way it moved, how steadily, and whether that direction is good news for this number.
 */
export type TrendShape = 'steady' | 'mostly' | 'bumpy' | 'flat' | 'turned';
export type TrendTone = 'good' | 'bad' | 'neutral';

export interface MetricTrend {
  direction: 'up' | 'down' | 'flat';
  shape: TrendShape;
  /** Green when the move is good news for this number, red when it isn't, grey when it's mixed or flat. */
  tone: TrendTone;
  /** A few words for the tile: "Up every year". */
  short: string;
  /** One sentence with the numbers: "Sales rose every year, from $21M in 2018 to $142M in 2025 — about 31% a year." */
  sentence: string;
  /** What that means for an owner, in plain words. */
  meaning: string;
  /** Years covered, e.g. "2018–2025". */
  span: string;
}

interface TrendSpec {
  subject: string;
  /** Which way is good news. */
  better: 'up' | 'down';
  /** Below this overall change it counts as flat (points for %, a share of the bigger end otherwise). */
  flat: number;
  kind: 'pct-points' | 'relative';
  format: (v: number) => string;
  meaning: { up: string; down: string; flat: string };
}

const BUMPY_NOTE = 'Small companies often have uneven years — judge the level and the research’s explanation, not a single year.';

const SPECS: Partial<Record<MetricKey, TrendSpec>> = {
  revenueGrowth: {
    subject: 'Sales', better: 'up', flat: 0.05, kind: 'relative', format: (v) => money(v),
    meaning: {
      up: 'Selling more every year is the first engine of a 100-bagger.',
      down: 'Shrinking sales are a warning sign — look for the reason in the research.',
      flat: 'Sales aren’t growing yet — a 100-bagger needs them to.',
    },
  },
  freeCashFlow: {
    subject: 'Free cash flow', better: 'up', flat: 0.05, kind: 'relative', format: (v) => money(v),
    meaning: {
      up: 'More spare cash each year to grow, pay down debt or buy back shares — without borrowing.',
      down: 'Less spare cash than before — check whether it’s spending to grow or struggling.',
      flat: 'Spare cash is holding level — fine, but growth here is what lifts the value.',
    },
  },
  roic: {
    subject: 'Return on capital', better: 'up', flat: 3, kind: 'pct-points', format: (v) => pct(v),
    meaning: {
      up: 'Each dollar the company puts back in earns more than it used to.',
      down: 'Each dollar reinvested earns less than before — check the level too, not only the direction.',
      flat: 'It earns about the same on its money each year — what matters is whether that level is high.',
    },
  },
  grossMargin: {
    subject: 'Gross margin', better: 'up', flat: 2, kind: 'pct-points', format: (v) => pct(v),
    meaning: {
      up: 'Each sale keeps more money than before — often a sign of pricing power.',
      down: 'Each sale keeps less money than before — watch for price pressure or rising costs.',
      flat: 'Each sale keeps about the same share of money — steady is fine here.',
    },
  },
  netCash: {
    subject: 'Cash minus debt', better: 'up', flat: 0.05, kind: 'relative', format: (v) => money(v),
    meaning: {
      up: 'The cash cushion is growing, so a bad year hurts less.',
      down: 'The cushion is shrinking — more debt or less cash than before.',
      flat: 'The cushion is about the same size as before.',
    },
  },
  shareCount: {
    subject: 'The number of shares', better: 'down', flat: 0.02, kind: 'relative', format: (v) => `${v.toFixed(1)}M`,
    meaning: {
      up: 'New shares are being issued, so each share you own is a slightly smaller slice of the company.',
      down: 'The company is buying back shares, so each share you own is a bigger slice of the company.',
      flat: 'Your slice of the company isn’t being watered down.',
    },
  },
};

/** "TTM Sep-25" → "the 12 months to Sep-25" — pros' shorthand reads oddly to a beginner. */
export function periodLabel(label: string): string {
  const m = /^TTM\b\s*(.*)$/i.exec(label.trim());
  if (!m) return label;
  return m[1] ? `the 12 months to ${m[1]}` : 'the latest 12 months';
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function describeTrend(metric: Pick<Metric, 'key' | 'series'>): MetricTrend | null {
  const spec = SPECS[metric.key];
  const pts = (metric.series ?? []).filter((p) => Number.isFinite(p.value));
  if (!spec || pts.length < 2) return null;

  const vals = pts.map((p) => p.value);
  const first = vals[0]!;
  const last = vals[vals.length - 1]!;
  const from = periodLabel(pts[0]!.label);
  const to = periodLabel(pts[pts.length - 1]!.label);
  const span = `${pts[0]!.label}–${pts[pts.length - 1]!.label}`;
  const f = spec.format;
  const S = spec.subject;
  const steps = vals.length - 1;

  const total = last - first;
  const size = spec.kind === 'pct-points' ? Math.abs(total) : Math.abs(total) / Math.max(Math.abs(first), Math.abs(last), 1e-9);
  const toneFor = (dir: 'up' | 'down'): TrendTone => (dir === spec.better ? 'good' : 'bad');

  // Money that crossed zero: "turned positive" says more than "up 500%".
  const signFlips = vals.slice(1).filter((v, i) => Math.sign(v) !== Math.sign(vals[i]!) && v !== 0 && vals[i] !== 0).length;
  if (spec.kind === 'relative' && signFlips === 1 && Math.sign(first) !== Math.sign(last)) {
    const dir = last > 0 ? 'up' : 'down';
    let at = vals.length - 1;
    while (at > 0 && Math.sign(vals[at - 1]!) === Math.sign(last)) at--;
    const year = periodLabel(pts[at]!.label);
    return {
      direction: dir, shape: 'turned', tone: toneFor(dir), span,
      short: dir === 'up' ? `Turned positive in ${year}` : `Turned negative in ${year}`,
      sentence: at === vals.length - 1
        ? `${S} was ${f(first)} in ${from} and turned ${dir === 'up' ? 'positive' : 'negative'} in ${to}: ${f(last)}.`
        : dir === 'up'
        ? `${S} was ${f(first)} in ${from}, turned positive in ${year} and reached ${f(last)} in ${to}.`
        : `${S} was ${f(first)} in ${from} but turned negative in ${year} — ${f(last)} in ${to}.`,
      meaning: spec.meaning[dir],
    };
  }

  if (size < spec.flat) {
    return {
      direction: 'flat', shape: 'flat', tone: spec.better === 'down' ? 'good' : 'neutral', span,
      short: 'Holding steady',
      sentence: steps === 1
        ? `${S} barely moved: ${f(first)} in ${from}, ${f(last)} in ${to}.`
        : `${S} has held about level since ${from}: ${f(first)} then, ${f(last)} in ${to}.`,
      meaning: spec.meaning.flat,
    };
  }

  const dir: 'up' | 'down' = total > 0 ? 'up' : 'down';
  let withDir = 0;
  let against = 0;
  for (let i = 1; i < vals.length; i++) {
    const d = vals[i]! - vals[i - 1]!;
    if ((dir === 'up' && d > 0) || (dir === 'down' && d < 0)) withDir++;
    else if (d !== 0) against++;
  }
  const share = withDir / steps;
  const shape: TrendShape = steps === 1 || against === 0 ? 'steady' : share >= 0.6 ? 'mostly' : 'bumpy';
  const verb = dir === 'up' ? 'rose' : 'fell';
  const word = dir === 'up' ? 'Up' : 'Down';

  // Talk in "years" when the history is yearly (the latest point may be a part year like "TTM Sep-25"),
  // and give a yearly pace only when every point is a full year.
  const isYear = (l: string) => /^(FY)?\s?\d{4}$/.test(l);
  const yearly = pts.slice(0, -1).every((p) => isYear(p.label));
  const pace = yearly && isYear(pts[pts.length - 1]!.label) && spec.kind === 'relative' && first > 0 && last > 0 && steps >= 3
    ? (Math.pow(last / first, 1 / steps) - 1) * 100 : null;
  const paceText = pace !== null && Math.abs(pace) >= 1 ? ` — ${dir === 'down' ? 'down ' : ''}about ${Math.abs(pace).toFixed(0)}% a year` : '';
  const fromTo = `from ${f(first)} in ${from} to ${f(last)} in ${to}`;

  if (shape === 'bumpy') {
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return {
      direction: dir, shape, tone: 'neutral', span,
      short: `Bumpy — ${dir === 'up' ? 'up' : 'down'} overall`,
      sentence: `${S} has been bumpy, swinging between ${f(lo)} and ${f(hi)} since ${from}. Overall it ${verb}, ${fromTo}.`,
      meaning: `${spec.meaning[dir]} ${BUMPY_NOTE}`,
    };
  }

  return {
    direction: dir, shape, tone: toneFor(dir), span,
    short: steps === 1 ? `${word} since ${from}`
      : shape === 'steady' ? (yearly ? `${word} every year` : `${dir === 'up' ? 'Rising' : 'Falling'} steadily`)
      : yearly ? `${word} ${withDir} of ${steps} years` : `Mostly ${word.toLowerCase()}`,
    sentence: steps === 1
      ? `${S} ${verb} ${fromTo}.`
      : shape === 'steady'
        ? `${S} ${verb} ${yearly ? 'every year' : 'steadily'}, ${fromTo}${paceText}.`
        : yearly
          ? `${S} ${verb} in ${withDir} of ${steps} years (${plural(against, 'year')} the other way), ${fromTo}${paceText}.`
          : `${S} mostly ${verb}, ${fromTo}.`,
    meaning: spec.meaning[dir],
  };
}
