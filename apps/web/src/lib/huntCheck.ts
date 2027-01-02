import { normalizeSettings, type ResearchSettings } from '@hb/shared';
import { listJoin, type FilterKey } from './filterHelp.ts';
import type { TraitFacts } from './findTraits.ts';
import { money } from './format.ts';
import { listingFor } from './howToBuy.ts';

/**
 * "How strict is all of it together?" — sums your filters up in words, and tries them on the companies Claude has
 * already researched. Those were mostly found with the standard filters, so this is a feel for how strict a set is,
 * never a count of the whole market; the screen says so.
 */

export const FILTER_KEYS: FilterKey[] = ['maxMarketCapUsd', 'minRoicPct', 'minInsiderPct', 'markets', 'avoidSectors'];

const size = (usd: number) => money(usd).replace(/\.0(?=[A-Z])/, '');
const THE = new Set(['US', 'UK']);
const orList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);

/** Your filters as one plain description of what Claude looks for. */
export function huntSentence(s: ResearchSettings): string {
  const earns = s.minRoicPct > 0 ? `earn at least ${s.minRoicPct}% a year on their money` : '';
  const owned = s.minInsiderPct > 0 ? `are at least ${s.minInsiderPct}% owned by the people who run them` : '';
  const must = [earns, owned].filter(Boolean).join(' and ');
  const where = s.markets.length ? ` Listed in ${orList(s.markets.map((m) => (THE.has(m) ? `the ${m}` : m)))}.` : '';
  const never = s.avoidSectors.length ? ` No ${listJoin(s.avoidSectors)}.` : '';
  return `Companies worth up to ${size(s.maxMarketCapUsd)}${must ? ` that ${must}` : ', whatever they earn and whoever owns them'}.${where}${never}`;
}

/** The current choice of one filter, short enough for a row. */
export function filterValue(k: FilterKey, s: ResearchSettings): string {
  switch (k) {
    case 'maxMarketCapUsd': return `Up to ${size(s.maxMarketCapUsd)}`;
    case 'minRoicPct': return s.minRoicPct > 0 ? `${s.minRoicPct}% a year or more` : 'Any';
    case 'minInsiderPct': return s.minInsiderPct > 0 ? `${s.minInsiderPct}% or more` : 'Any';
    case 'markets': return s.markets.length ? s.markets.join(', ') : 'None yet: pick at least one';
    case 'avoidSectors': return s.avoidSectors.length ? s.avoidSectors.join(', ') : 'Nothing skipped';
  }
}

/** Same filters, whatever order the markets and sectors were tapped in. */
export const sameFilters = (a: ResearchSettings, b: ResearchSettings) =>
  JSON.stringify(normalizeSettings(a)) === JSON.stringify(normalizeSettings(b));

const COUNTRY_MARKET: Record<string, string> = {
  Canada: 'Canada', 'the UK': 'UK', Israel: 'Israel', Australia: 'Australia',
  Germany: 'Europe', Europe: 'Europe', 'the Nordics': 'Europe', Norway: 'Europe', Sweden: 'Europe', Denmark: 'Europe', Finland: 'Europe',
  Italy: 'Europe', Spain: 'Europe', Austria: 'Europe', Switzerland: 'Europe', Poland: 'Europe',
  Japan: 'Asia', 'Hong Kong': 'Asia', Singapore: 'Asia',
};

/** Which market chip an exchange belongs to, or null when we can't tell. */
export function marketOf(exchange: string | undefined): string | null {
  if (!exchange) return null;
  const l = listingFor(exchange);
  if (l.kind === 'us' || l.kind === 'otc') return 'US';
  return (l.country && COUNTRY_MARKET[l.country]) || null;
}

const SECTOR_WORDS: Record<string, RegExp> = {
  Biotech: /biotech|biopharma|drug (develop|discovery|maker)|pharmaceutical/,
  Mining: /\bmin(ing|er|ers)\b/,
  'Oil & gas': /\boil\b|natural gas|petroleum/,
  Banks: /\bbank(s|ing)?\b/,
  Crypto: /crypto|bitcoin|blockchain/,
  Cannabis: /cannabis|marijuana/,
  'Real estate': /real estate|\breits?\b|homebuild|home builder/,
};

/** The skippable sector a company's own sector words belong to. "Data mining" isn't mining. */
export function skipSectorOf(sector: string | undefined, options: readonly string[]): string | null {
  const words = (sector ?? '').toLowerCase().replace(/data mining/g, '');
  return options.find((o) => SECTOR_WORDS[o]?.test(words)) ?? null;
}

const trim = (n: number) => String(Math.round(n * 10) / 10);

/**
 * Why this filter leaves the company out, or null if it doesn't. A number the research couldn't find never rules a
 * company out: the research run treats it the same way (research/GUIDE.md, "where data exists").
 */
export function leftOutBy(k: FilterKey, s: ResearchSettings, f: TraitFacts): string | null {
  switch (k) {
    case 'maxMarketCapUsd':
      return f.marketCapUsd != null && f.marketCapUsd > s.maxMarketCapUsd ? `Worth ${money(f.marketCapUsd)}` : null;
    case 'minRoicPct':
      return s.minRoicPct > 0 && f.roicPct != null && f.roicPct < s.minRoicPct ? `Earns ${trim(f.roicPct)}% on its money` : null;
    case 'minInsiderPct':
      return s.minInsiderPct > 0 && f.insiderPct != null && f.insiderPct < s.minInsiderPct ? `${trim(f.insiderPct)}% owned by insiders` : null;
    case 'markets': {
      const m = marketOf(f.exchange);
      return m && !s.markets.includes(m) ? `Listed in ${THE.has(m) ? `the ${m}` : m}` : null;
    }
    case 'avoidSectors': {
      const hit = skipSectorOf(f.sector, s.avoidSectors);
      return hit ? `Works in ${hit.toLowerCase()}` : null;
    }
  }
}

export type Strictness = 'roomy' | 'strict' | 'very-strict' | 'nothing' | 'unknown';
export interface HuntRow<R> { item: R; why: string[] }
export interface HuntCheck<R> {
  total: number;
  fit: R[];
  /** Left out, the near misses (one reason) first. */
  out: HuntRow<R>[];
  strictness: Strictness;
  /** The filter that costs you most: `alone` companies fit everything else. */
  narrowest: { key: FilterKey; alone: number; total: number } | null;
}

/** Too few companies say nothing about how strict a set of filters is. */
export const MIN_COMPANIES = 5;

/** Tries the filters on every researched company. Null when there's too little research to say anything. */
export function huntCheck<R extends { facts?: TraitFacts }>(s: ResearchSettings, companies: readonly R[]): HuntCheck<R> | null {
  const known = companies.filter((c) => c.facts);
  if (known.length < MIN_COMPANIES) return null;
  const fit: R[] = [];
  const out: HuntRow<R>[] = [];
  const cost = new Map(FILTER_KEYS.map((k) => [k, { key: k, alone: 0, total: 0 }]));
  for (const item of known) {
    const hits = FILTER_KEYS.map((k) => ({ k, why: leftOutBy(k, s, item.facts!) })).filter((h) => h.why);
    if (!hits.length) { fit.push(item); continue; }
    out.push({ item, why: hits.map((h) => h.why!) });
    for (const h of hits) cost.get(h.k)!.total += 1;
    if (hits.length === 1) cost.get(hits[0]!.k)!.alone += 1;
  }
  out.sort((a, b) => a.why.length - b.why.length);
  const worst = [...cost.values()].sort((a, b) => b.alone - a.alone || b.total - a.total)[0]!;
  // Nothing researched in any market you picked: "none fit" would only mean Claude hasn't looked there.
  const covered = known.some((c) => { const m = marketOf(c.facts!.exchange); return !!m && s.markets.includes(m); });
  const share = fit.length / known.length;
  const strictness: Strictness = !covered ? 'unknown'
    : !fit.length ? 'nothing' : share < 0.25 ? 'very-strict' : share < 0.5 ? 'strict' : 'roomy';
  return { total: known.length, fit, out, strictness, narrowest: covered && worst.total ? worst : null };
}

export const STRICTNESS: Record<Exclude<Strictness, 'unknown'>, { label: string; tone: 'good' | 'ok' | 'bad' }> = {
  roomy: { label: 'Room to choose', tone: 'good' },
  strict: { label: 'Strict', tone: 'ok' },
  'very-strict': { label: 'Very strict', tone: 'bad' },
  nothing: { label: 'Too strict', tone: 'bad' },
};

const NAMES: Record<FilterKey, string> = {
  maxMarketCapUsd: 'Company size', minRoicPct: 'What it earns on its money', minInsiderPct: 'Insider ownership',
  markets: 'Your markets', avoidSectors: 'Skipped sectors',
};
const n = (c: number) => (c === 1 ? '1 company' : `${c} companies`);

/** Which filter narrows the hunt most, said plainly. */
export function narrowestLine(w: NonNullable<HuntCheck<unknown>['narrowest']>): { name: string; rest: string } {
  const verb = w.key === 'markets' || w.key === 'avoidSectors' ? 'narrow' : 'narrows';
  const leave = verb === 'narrow' ? 'leave' : 'leaves';
  return {
    name: NAMES[w.key],
    rest: w.alone
      ? `${verb} it most: ${verb === 'narrow' ? 'they' : 'it'} ${leave} out ${n(w.alone)} that ${w.alone === 1 ? 'fits' : 'fit'} everything else.`
      : `${leave} out ${n(w.total)}, but each misses on something else too.`,
  };
}
