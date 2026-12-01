import type { Report } from '@hb/shared';

/**
 * "The two engines" playground: a stock's return ≈ (how much profits grow) × (how much more
 * investors pay for each dollar of profit). Pure math, so the report card can let a beginner
 * move the dials and see what it would really take to reach 100×.
 */

export const TARGET = 100;
export const GROWTH_RANGE = { min: 0, max: 40 } as const; // % a year
export const YEARS_RANGE = { min: 5, max: 25 } as const;
export const MULTIPLE_RANGE = { min: 5, max: 60 } as const; // price ÷ profit at the end
/** Profit growth this high, kept up for a decade or more, is rare. */
export const RARE_GROWTH_PCT = 25;
export const DEFAULT_YEARS = 15;

export interface EngineInputs {
  growthPct: number;
  years: number;
  /** What investors pay per $1 of profit today (null when the research has no number). */
  multipleNow: number | null;
  /** What they might pay at the end. */
  multipleEnd: number;
}

export interface EngineResult {
  /** How many times bigger profits get. */
  business: number;
  /** How much more (or less) investors pay per $1 of profit. */
  valuation: number;
  /** Times your money: business × valuation. */
  total: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Starting dials from the research's own estimate. */
export function defaultInputs(r: Pick<Report, 'twinEngines'>): EngineInputs {
  const t = r.twinEngines;
  const now = t.multipleNow && t.multipleNow > 0 ? t.multipleNow : null;
  return {
    growthPct: clamp(Math.round(t.earningsGrowthPct ?? 15), GROWTH_RANGE.min, GROWTH_RANGE.max),
    years: DEFAULT_YEARS,
    multipleNow: now,
    multipleEnd: clamp(Math.round(t.multipleFair ?? now ?? 20), MULTIPLE_RANGE.min, MULTIPLE_RANGE.max),
  };
}

export function valuationChange(i: Pick<EngineInputs, 'multipleNow' | 'multipleEnd'>): number {
  return i.multipleNow ? i.multipleEnd / i.multipleNow : 1;
}

export function runEngines(i: EngineInputs): EngineResult {
  const business = Math.pow(1 + i.growthPct / 100, i.years);
  const valuation = valuationChange(i);
  return { business, valuation, total: business * valuation };
}

/** Years until the stock reaches `target`× at this growth and end valuation; null if never. */
export function yearsToTarget(i: EngineInputs, target = TARGET): number | null {
  const need = target / valuationChange(i);
  if (need <= 1) return 0;
  if (i.growthPct <= 0) return null;
  return Math.log(need) / Math.log(1 + i.growthPct / 100);
}

/** Yearly profit growth needed to reach `target`× in `years` with this end valuation. */
export function growthNeeded(i: EngineInputs, target = TARGET): number {
  const need = target / valuationChange(i);
  if (need <= 1) return 0;
  return (Math.pow(need, 1 / i.years) - 1) * 100;
}

/** "×23", "×1.3", "×0.8" — one decimal below 10, whole numbers above. */
export function times(v: number): string {
  if (v >= 1000) return `×${Math.round(v).toLocaleString('en-US')}`;
  return `×${v >= 9.95 ? Math.round(v) : v.toFixed(1)}`;
}

export interface EngineVerdict {
  tone: 'good' | 'ok' | 'bad';
  headline: string;
  detail: string;
  /** Extra honesty notes about the dials themselves. */
  cautions: string[];
}

export function engineVerdict(i: EngineInputs): EngineVerdict {
  const { total, valuation } = runEngines(i);
  const cautions: string[] = [];
  if (i.growthPct > RARE_GROWTH_PCT && i.years >= 10) {
    cautions.push(`Growing profits over ${RARE_GROWTH_PCT}% a year for ${i.years} years is rare — most companies slow down as they get bigger.`);
  }
  if (valuation < 0.95) {
    cautions.push('Investors paying less per dollar of profit at the end works against you — engine 2 runs in reverse.');
  }
  if (!i.multipleNow) {
    cautions.push('The research has no price-to-profit number for this company yet, so only engine 1 is counted.');
  }

  if (total >= TARGET) {
    const y = yearsToTarget(i) ?? i.years;
    return {
      tone: 'good',
      headline: `That’s a 100-bagger — reached in about ${Math.max(1, Math.round(y))} years.`,
      detail: 'Only if both engines keep running that long. Few companies manage it, which is why the app suggests owning ten.',
      cautions,
    };
  }
  const need = growthNeeded(i);
  const y = yearsToTarget(i);
  const alt = y !== null && y <= 40 ? ` Or keep ${i.growthPct}% a year for about ${Math.round(y)} years.` : '';
  return {
    tone: total >= 10 ? 'ok' : 'bad',
    headline: total >= 10
      ? `A great result, but short of 100×.`
      : total >= 1 ? 'Short of 100× — by a lot.' : 'You’d lose money at these numbers.',
    detail: `To reach 100× in ${i.years} years, profits would need to grow about ${Math.round(need)}% a year.${alt}`,
    cautions,
  };
}

/** Where `total` sits on a log scale from 1× to 100× (0–1, capped), for the progress bar. */
export function progressTo100(total: number): number {
  if (total <= 1) return 0;
  return Math.min(1, Math.log(total) / Math.log(TARGET));
}
