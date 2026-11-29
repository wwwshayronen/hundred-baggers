import type { ResearchSettings } from '@hb/shared';
import { money } from './format.ts';
import { GLOSSARY } from './glossary.ts';

export type FilterKey = 'maxMarketCapUsd' | 'minRoicPct' | 'minInsiderPct' | 'markets' | 'avoidSectors';
export type HintTone = 'good' | 'ok' | 'bad' | 'muted';
export interface FilterHint { text: string; tone: HintTone }

/** What the chosen company-size limit means in everyday words. */
export function capHint(cap: number): FilterHint {
  const hundredX = money(cap * 100);
  if (cap <= 500e6) return { text: `Tiny companies only. Most room to grow — a 100× would make it ${hundredX} — but the biggest swings.`, tone: 'good' };
  if (cap <= 1e9) return { text: `Small companies. A 100× would make it ${hundredX} — rare, but it has happened. The classic 100-bagger zone.`, tone: 'good' };
  if (cap <= 2e9) return { text: `Includes bigger companies. Calmer, but a 100× would need a ${hundredX} giant.`, tone: 'ok' };
  return { text: `Includes mid-size companies. Steadier, but a 100× would need a ${hundredX} giant — very unlikely.`, tone: 'bad' };
}

/** What the minimum return on capital means. */
export function roicHint(pct: number): FilterHint {
  if (pct <= 0) return { text: 'Any — Claude won’t filter on this. Expect more early-stage companies that don’t make money yet.', tone: 'bad' };
  const per = `Every $100 the company invests must earn at least $${pct} a year.`;
  if (pct < 10) return { text: `${per} A low bar — lets in average businesses.`, tone: 'ok' };
  if (pct < 25) return { text: `${per} A strong bar: the compounding engine 100-baggers tend to have.`, tone: 'good' };
  return { text: `${per} Very strict — only exceptional businesses, so fewer picks to choose from.`, tone: 'ok' };
}

/** What the minimum insider ownership means. */
export function insiderHint(pct: number): FilterHint {
  if (pct <= 0) return { text: 'Any — the bosses don’t need to own shares.', tone: 'bad' };
  const per = `Founders and managers must own at least ${pct}% of the company.`;
  if (pct < 5) return { text: `${per} A token amount.`, tone: 'ok' };
  if (pct < 25) return { text: `${per} Real skin in the game: they get rich only if you do.`, tone: 'good' };
  return { text: `${per} Very strict — mostly founder-run companies, so fewer picks.`, tone: 'ok' };
}

export function marketsHint(markets: string[]): FilterHint {
  if (!markets.length) return { text: 'Pick at least one market.', tone: 'bad' };
  if (markets.length === 1) return { text: `Only ${markets[0]}. Fewer companies to choose from, but easier to follow and to buy.`, tone: 'muted' };
  return { text: `${markets.length} markets. Check that your broker can buy shares in each.`, tone: 'muted' };
}

export function sectorsHint(avoid: string[]): FilterHint {
  if (!avoid.length) return { text: 'Claude may pick from any industry.', tone: 'muted' };
  return { text: `Claude won’t pick ${listJoin(avoid)}.`, tone: 'muted' };
}

export function hintFor(key: FilterKey, s: ResearchSettings): FilterHint {
  switch (key) {
    case 'maxMarketCapUsd': return capHint(s.maxMarketCapUsd);
    case 'minRoicPct': return roicHint(s.minRoicPct);
    case 'minInsiderPct': return insiderHint(s.minInsiderPct);
    case 'markets': return marketsHint(s.markets);
    case 'avoidSectors': return sectorsHint(s.avoidSectors);
  }
}

export function listJoin(items: string[]): string {
  const xs = items.map((x) => x.toLowerCase().replace(/^(us|uk)$/, (m) => m.toUpperCase()));
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`;
}

export interface FilterExplainer {
  title: string;
  /** Professional term, when there is one. */
  term?: string;
  what: string;
  good: string;
  why: string;
  /** What moving this filter does to your daily pick. */
  tradeOff: string;
}

/** The ⓘ sheet behind each research filter. Number filters reuse the metric glossary. */
export const FILTER_EXPLAINERS: Record<FilterKey, FilterExplainer> = {
  maxMarketCapUsd: {
    title: 'Biggest company size',
    term: GLOSSARY.marketCap.term,
    what: GLOSSARY.marketCap.what,
    good: GLOSSARY.marketCap.good,
    why: GLOSSARY.marketCap.why100x,
    tradeOff: 'Lower = smaller companies with more room to grow, but bigger price swings and more that fail. Higher = steadier companies that rarely grow 100×.',
  },
  minRoicPct: {
    title: 'Earns at least this on its money',
    term: GLOSSARY.roic.term,
    what: GLOSSARY.roic.what,
    good: GLOSSARY.roic.good,
    why: GLOSSARY.roic.why100x,
    tradeOff: 'Higher = only top-quality businesses, but fewer to choose from and young companies that haven’t turned a profit yet are left out. Lower = more choice, more average businesses.',
  },
  minInsiderPct: {
    title: 'Owned by insiders, at least',
    term: GLOSSARY.insiderOwnership.term,
    what: GLOSSARY.insiderOwnership.what,
    good: GLOSSARY.insiderOwnership.good,
    why: GLOSSARY.insiderOwnership.why100x,
    tradeOff: 'Higher = mostly founder-run companies, but fewer picks and more depends on one or two people. Lower = more choice, including professionally managed companies.',
  },
  markets: {
    title: 'Markets',
    what: 'The countries whose stock exchanges Claude searches for your daily pick.',
    good: 'Pick the markets your broker lets you buy in. More markets = more companies to choose from.',
    why: 'Great small companies exist everywhere, and the ones far from Wall Street are often the most overlooked.',
    tradeOff: 'More markets = a wider hunt, but some shares may be harder or costlier to buy, and reports may come in other currencies.',
  },
  avoidSectors: {
    title: 'Skip these sectors',
    what: 'Industries Claude will never pick for you.',
    good: 'Skip industries you don’t understand or don’t want to own. Biotech, mining and crypto are skipped by default: their results depend on one drug trial, the price of a metal or a coin — hard to judge from the numbers.',
    why: 'You’re meant to hold a 100-bagger for 10+ years through scary drops. That’s much easier with a business you understand.',
    tradeOff: 'Skipping more = picks you’re comfortable with, but fewer companies in the hunt.',
  },
};
