import type { Report, Section, SectionId } from '@hb/shared';
import { LOOK_UP, lookUpUrl } from './checkPlan.ts';
import type { PastCall, SinceItem } from './lookBack.ts';
import { goalPlace, riskKind } from './riskGuide.ts';
import { lookCards, priceCard, resultsCard, type LookCard } from './secondLook.ts';
import { startingAnswers } from './storyCheck.ts';

/**
 * Looking back at a call needs something to judge it by. For a stock you're waiting on that's what you named (the same
 * cards as the watchlist's second look); for one you passed on or sold, it's what would prove you wrong. Every word
 * about the company is the research's own; `LookBackScreen` renders the cards. Pure logic.
 */

/** Why you said no. `own`: words we can't place, or none written down. */
export type DoubtKind = 'understand' | 'price' | 'debt' | 'numbers' | 'story' | 'risk' | 'own';

const DOUBTS: [DoubtKind, RegExp][] = [
  ['understand', /\b(understand|figure out|makes? no sense|confus\w+|too complicated)\b/],
  // As on the watchlist, not a bare "price": "it raises prices" is about the business.
  ['price', /\b(too expensive|expensive|overvalued|valuation|pric(e)?y|(share|stock|the|a|fair|better|high) price|price (feels|is|looks|seems))\b/],
  ['debt', /\b(debts?|borrow\w*|loans?|owes?)\b/],
  ['numbers', /\b(numbers|growth|grow(s|ing)?|sales|revenue|profits?|profitable|margins?|makes? (no|any|little) money|losing money|loss(es)?)\b/],
  ['story', /\b(story|believe|convinced|hype|copy|copied|rivals?|compet\w+)\b/],
  ['risk', /\b(risk(s|y)?|dangerous|depends on|one (big )?customer)\b/],
];

/** What your reason for passing was about, in a fixed order. */
export function doubtsIn(reason: string | undefined): DoubtKind[] {
  const t = (reason ?? '').toLowerCase().replace(/’/g, "'");
  const found = DOUBTS.filter(([, re]) => re.test(t)).map(([k]) => k);
  return found.length ? found : ['own'];
}

export interface Doubt extends Omit<LookCard, 'kind'> { kind: string }

const WRONG = 'What would prove you wrong';
const points = (label: string, items: readonly string[]) => (items.length ? { points: [{ label, items: [...items] }] } : {});
const RANK = { bad: 0, ok: 1, good: 2 } as const;

/** What the research says must go right, the parts you can see in its results first. */
function goals(r: Report | null, n: number): string[] {
  const all = r?.mustGoRight ?? [];
  return [...all.filter((t) => goalPlace(t) === 'results'), ...all.filter((t) => goalPlace(t) !== 'results')].slice(0, n);
}

/** The weakest of the three answers about the business itself; the price and the owners are other questions. */
function weakest(r: Report | null): Section | null {
  const ids: SectionId[] = ['growth', 'profitability', 'safety'];
  const list = (r?.sections ?? []).filter((s) => ids.includes(s.id) && s.verdict);
  return list.reduce<Section | null>((w, s) => (!w || RANK[s.grade] < RANK[w.grade] ? s : w), null);
}

const said = (s: Section) => `Claude’s answer then to “${s.title}”: ${s.verdict}`;

function passedCards(c: PastCall, r: Report | null, now: Date): Doubt[] {
  const results = { label: LOOK_UP.results, url: lookUpUrl('results', c) };
  const news = { label: LOOK_UP.news, url: lookUpUrl('news', c) };
  return doubtsIn(c.reason).map((kind): Doubt => {
    switch (kind) {
      case 'understand': return {
        kind, title: 'Could you explain it to a friend now?',
        lines: [...(r?.whatTheyDo ? [r.whatTheyDo] : []), 'If you still can’t say how it makes money, passing was a good call. If you can, that reason is gone.'],
        link: { label: 'Read the story again', to: { name: 'report', id: c.id, tab: 'story' } },
      };
      case 'price': return priceCard(asStock(c), r, now);
      case 'debt': {
        const safety = r?.sections.find((s) => s.id === 'safety');
        return {
          kind, title: 'Is the debt still a worry?',
          lines: [...(safety?.verdict ? [said(safety)] : []), safety?.grade === 'good'
            ? 'The research saw no debt problem then, so your doubt holds only if it has borrowed a lot since.'
            : 'You’d be wrong if it has paid debt down, or earns enough to carry it easily, while it keeps growing.'],
          link: results,
        };
      }
      case 'numbers': {
        const weak = weakest(r);
        return {
          kind, title: 'Have the numbers got stronger?',
          lines: [!weak ? 'Compare its newest results with what you saw then.'
            : weak.grade === 'good' ? 'The research found growth, profit and safety all strong then, so your doubt went further than Claude’s. Do the newest results back you up?'
            : said(weak)],
          ...points(WRONG, goals(r, 2)), link: results,
        };
      }
      case 'story': return {
        kind, title: 'Is the story coming true?',
        lines: ['A story you didn’t believe can still happen. These are the parts the research said must go right.'],
        ...points(WRONG, goals(r, 3)), link: news,
      };
      case 'risk': {
        const risks = (r?.bear ?? []).slice(0, 2);
        // How to place an order isn't something to judge an old pass by.
        const looks = [...new Set(risks.map(riskKind).filter((k) => k?.id !== 'trading').map((k) => k?.look).filter((x): x is string => !!x))];
        return {
          kind, title: 'Is it still as risky?',
          lines: ['You’d be wrong if what worried you got smaller, not if the price went up.'],
          ...(risks.length ? { points: [{ label: 'What could go wrong, from the research', items: risks }, ...(looks.length ? [{ label: 'What to look for', items: looks }] : [])] } : {}),
          link: news,
        };
      }
      case 'own': return {
        kind, title: 'What would prove you wrong?',
        lines: [goals(r, 2).length ? 'The research said these must go right. If they’re happening, look again. If not, passing still makes sense.'
          : 'Look for news since you passed. If nothing big changed, passing still makes sense.'],
        ...points('Must go right', goals(r, 2)), link: news,
      };
    }
  });
}

function soldCards(c: PastCall, r: Report | null): Doubt[] {
  const s = c.sold;
  const results = { label: LOOK_UP.results, url: lookUpUrl('results', c) };
  const news = { label: LOOK_UP.news, url: lookUpUrl('news', c) };
  if (s?.swappedFor || s?.reason === 'better-idea') return [{
    kind: 'swap', title: 'Was the other stock the stronger one?',
    lines: [`${s.swappedFor ? `You gave ${c.ticker}’s place to ${s.swappedFor}.` : `You had a better idea than ${c.ticker}.`} Compare how the two businesses are doing, not which price went up more.`],
    ...points(`For ${c.ticker}, these had to go right`, goals(r, 2)), link: results,
  }];
  switch (s?.reason) {
    case 'need-money': return [{
      kind: 'money', title: 'It wasn’t about the company',
      lines: [`You sold because you needed the money, so nothing about ${c.ticker} can prove you wrong. What’s worth asking: was money you might need soon in stocks?`],
      link: { label: 'See your money plan', to: { name: 'plan' } },
    }];
    case 'price-drop': case 'big-gain': return [{
      kind: 'business', title: 'Did the business keep going?',
      lines: [s.reason === 'price-drop' ? 'You sold because the price fell. That was a mistake only if the company itself stayed on track.' : 'You sold because the price rose. That was early only if the company itself kept growing.'],
      ...points(WRONG, goals(r, 3)), link: results,
    }];
    case 'story-broke': {
      // What you ticked as broken in your last check-up, as long as the research still has the same list.
      const a = r && startingAnswers(s.storyCheck, r.mustGoRight.length, r.killSwitches.length);
      const broken = a ? [...r.killSwitches.filter((_, i) => a.rethink[i] === 'bad'), ...r.mustGoRight.filter((_, i) => a.keep[i] === 'bad')] : [];
      return [{
        kind: 'broke', title: 'Has what changed been put right?',
        lines: ['You’d be wrong if the problem turned out to be small, or the company fixed it.'],
        ...(broken.length ? points('What you marked as broken', broken) : points('Signs it’s back on track', goals(r, 2))), link: news,
      }];
    }
    default: return [{
      kind: 'own', title: 'What would prove you wrong?',
      lines: [goals(r, 2).length ? 'The research said these must go right. If they’re happening, selling was early. If not, it still makes sense.' : 'Look for news since you sold. If nothing big changed, your reason still stands.'],
      ...points('Must go right', goals(r, 2)), link: news,
    }];
  }
}

const asStock = (c: PastCall) => ({
  id: c.id, ticker: c.ticker, name: c.name, fitScore: c.fitScore ?? 0, createdAt: c.at, decidedAt: c.at, decisionNote: c.reason,
});

/**
 * What to judge this call by, the most useful first. A stock you own gets a card only when nothing happened since:
 * otherwise your check-ups and the new research already say how it's going.
 */
export function judgeCards(c: PastCall, r: Report | null, since: readonly SinceItem[], openSlots: number | null, now = new Date()): Doubt[] {
  switch (c.kind) {
    case 'watchlist': return lookCards(asStock(c), r, openSlots, now);
    case 'passed': return passedCards(c, r, now);
    case 'sold': return soldCards(c, r);
    case 'added': return since.some((x) => x.kind === 'dive' || x.kind === 'story') ? []
      : [{ ...resultsCard(asStock(c), r, now), title: 'Is it going the way you hoped?' }];
  }
}
