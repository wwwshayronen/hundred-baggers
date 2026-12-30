import type { Report, SoldRecord } from '@hb/shared';
import type { Route } from '../app/routes.ts';
import { LOOK_UP, lookUpUrl } from './checkPlan.ts';
import { describeFreshness } from './freshness.ts';
import { priceText, sharePrice } from './howToBuy.ts';
import { reviewFor, type LookBackLog, type LookReview, type PastCall } from './lookBack.ts';
import { goalPlace, signalPlaces } from './riskGuide.ts';
import { callReason } from './sellCheck.ts';

/**
 * "A second look" at a stock on your watchlist: what you said you were waiting for, what the research says about
 * exactly that, and where to find out whether it has happened. Pure logic; SecondLook.tsx renders it.
 */

/** The parts of a watched stock this needs: a row on My 10 and a full report both have them. */
export interface WatchedStock {
  id: string;
  ticker: string;
  name: string;
  fitScore: number;
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
  sold?: SoldRecord;
}

/** What you can be waiting for. `sold`: it left your 10. `own`: words we can't place. `none`: nothing written down. */
export type WaitKind = 'price' | 'results' | 'understand' | 'slot' | 'sold' | 'own' | 'none';

const WAITS: [WaitKind, RegExp][] = [
  // Not a bare "price": "it raises prices" is about the business, not about what the stock costs.
  ['price', /\b(share price|stock price|(the|a|fair|better|lower|good) price|price (feels|is|looks|seems|falls|drops|comes|gets)|pric(e)?y|expensive|cheap(er)?|valuation|overvalued)\b/],
  ['results', /\b(results?|quarter(ly)?|earnings|annual report|next report|growth|grows?|sales|revenue|profits?|profitable|margins?|debt)\b/],
  ['understand', /\b(understand|learn|figure out|makes? sense)\b/],
  ['slot', /\b(slots?|(10|ten) (is|are) full)\b/],
];

/** What your own words say you're waiting for, always in the same order. */
export function waitingFor(s: Pick<WatchedStock, 'decisionNote' | 'sold'>): WaitKind[] {
  const said = callReason(s);
  if (!said) return [s.sold ? 'sold' : 'none'];
  if (said.label === 'Why you sold') return ['sold'];
  const t = said.text.toLowerCase();
  const found = WAITS.filter(([, re]) => re.test(t)).map(([k]) => k);
  return found.length ? found : ['own'];
}

export interface LookCard {
  kind: WaitKind;
  title: string;
  /** Plain sentences, the most useful first. */
  lines: string[];
  /** Points to look for, in the research's own words: good signs and bad ones never share a list. */
  points?: { label: string; items: string[] }[];
  /** Where to find out: a web search, or a place in the app. */
  link?: { label: string; url: string } | { label: string; to: Route };
}

/** Two multiples this near each other say the same thing: both are estimates. */
const CLOSE = 0.1;
const times = (n: number) => `${Math.round(n)}×`;
const twoDigits = (n: number) => Number(n.toPrecision(2));
const searchUrl = (words: string) => `https://www.google.com/search?q=${encodeURIComponent(words)}`;

/**
 * What the research's own yardstick says about the price: what investors paid for each $1 of yearly profit, against what
 * the research counts on later. Null when it doesn't give both, or they're too close to say anything.
 */
export function priceYardstick(r: Pick<Report, 'twinEngines' | 'exchange' | 'checklist' | 'sections'>): string | null {
  const { multipleNow: now, multipleFair: fair } = r.twinEngines ?? {};
  if (!now || !fair || !(now > 0) || !(fair > 0)) return null;
  const paid = `Investors then paid ${times(now)} its yearly profit`;
  if (Math.abs(fair / now - 1) < CLOSE) return `${paid}, about what the research counts on later. By that yardstick the price was neither high nor low.`;
  if (fair > now) return `${paid}. The research counts on ${times(fair)} later, so by its own yardstick the price wasn’t high.`;
  const price = sharePrice(r);
  const at = price ? priceText(twoDigits((price.value * fair) / now), r.exchange) : null;
  return `${paid}. The research counts on only ${times(fair)} later${at ? `, which is about ${at} a share if profits stay the same` : ''}. That’s a yardstick, not a target.`;
}

function priceCard(s: WatchedStock, r: Report | null, researched: string | null): LookCard {
  const price = r && sharePrice(r);
  const yard = r && priceYardstick(r);
  return {
    kind: 'price', title: 'Is the price better now?',
    lines: [
      price ? `One share cost ${price.text} ${price.when ? `(${price.when})` : `when Claude researched it (${researched})`}. The app doesn’t follow prices, so look up today’s.`
        : 'The app doesn’t follow prices. Look up today’s, and compare it with the day you put it here.',
      ...(yard ? [yard] : []),
    ],
    link: { label: 'Find today’s price', url: searchUrl(`${s.name} ${s.ticker} share price`) },
  };
}

function resultsCard(s: WatchedStock, r: Report | null, now: Date): LookCard {
  const f = r && describeFreshness(r, now);
  const age = f?.daysSinceLastLook ?? 0;
  const groups = r ? [
    { label: 'Good signs', items: r.mustGoRight.filter((t) => goalPlace(t) === 'results').slice(0, 2) },
    { label: 'Warning signs', items: r.killSwitches.filter((t) => signalPlaces(t)[0] === 'results').slice(0, 2) },
  ].filter((g) => g.items.length) : [];
  const newer = age >= 180 ? 'so newer ones should be out' : age >= 75 ? 'so newer ones may well be out' : 'so there may be nothing newer yet';
  return {
    kind: 'results', title: 'Are new results out?',
    lines: [f
      ? `The research ${f.numbersThrough ? `has numbers up to ${f.numbersThrough} and ` : ''}was last updated ${f.lastDeepDive?.ago ?? f.researchedAgo}. Companies report every 3 or 6 months, ${newer}.`
      : 'Companies report every 3 or 6 months. Look for the newest report on its “Investors” page.'],
    ...(groups.length ? { points: groups } : {}),
    link: { label: LOOK_UP.results, url: lookUpUrl('results', s) },
  };
}

/** One card per thing you're waiting for. `report` is null while it can't be read: every card still says where to look. */
export function lookCards(s: WatchedStock, report: Report | null, openSlots: number | null, now = new Date()): LookCard[] {
  const researched = report && describeFreshness(report, now).researchedOn;
  const news = { label: LOOK_UP.news, url: lookUpUrl('news', s) };
  return waitingFor(s).map((kind): LookCard => {
    switch (kind) {
      case 'price': return priceCard(s, report, researched);
      case 'results': return resultsCard(s, report, now);
      case 'understand': return {
        kind, title: 'Could you explain it to a friend?',
        lines: [...(report?.whatTheyDo ? [report.whatTheyDo] : []), 'If you can say how it makes money in a sentence, you’re there. If you still can’t, letting it go is a good call too.'],
        link: { label: 'Read the story again', to: { name: 'report', id: s.id, tab: 'story' } },
      };
      case 'slot': return {
        kind, title: 'Is there room now?',
        lines: [openSlots === null ? 'See My 10 for how many slots are open.'
          : openSlots > 0 ? `Yes: ${openSlots} of your 10 slots ${openSlots === 1 ? 'is' : 'are'} open. So the question is only whether you still want it.`
          : 'Not yet: your 10 are full. You could swap one out, but only if this is clearly the stronger one.'],
      };
      case 'sold': return {
        kind, title: 'Is the reason you sold gone?',
        lines: ['A stock you sold has to earn its place again. Look for a sign that what bothered you has really changed, not only that the price moved.'],
        link: news,
      };
      case 'own': return {
        kind, title: 'Has it happened?',
        lines: ['Look for news since you put it here. If you can’t tell in a few minutes, “not yet” is the honest answer.'],
        link: news,
      };
      case 'none': return {
        kind, title: 'What would make you buy it?',
        lines: ['You didn’t write down what you’re waiting for, so it can wait here forever. Name one thing, or let it go.'],
        ...(report?.mustGoRight.length ? { points: [{ label: 'The research says this must go right', items: report.mustGoRight.slice(0, 3) }] } : {}),
        link: news,
      };
    }
  });
}

/** This watch as a call you can look back at, so "not yet" is kept in the same log as your look-backs. */
export function watchCall(s: WatchedStock): PastCall {
  return {
    id: s.id, ticker: s.ticker, name: s.name, kind: s.sold ? 'sold' : 'watchlist',
    at: s.sold?.at ?? s.decidedAt ?? s.createdAt, reason: s.decisionNote?.trim() || undefined, fitScore: s.fitScore,
  };
}

/** Your last look at this exact watch, or null. */
export const lastLook = (log: LookBackLog, s: WatchedStock): LookReview | null => reviewFor(log, watchCall(s));

/** The question above the three answers. */
export function askLine(kinds: readonly WaitKind[], ticker: string): string {
  if (kinds.length === 1 && (kinds[0] === 'none' || kinds[0] === 'sold')) return `What about ${ticker} now?`;
  return kinds.length > 1 ? 'Has what you were waiting for happened?' : 'So, has it happened?';
}
