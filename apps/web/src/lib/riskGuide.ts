import type { Metric, MetricKey, Report, StoryAnswer, StoryCheck } from '@hb/shared';
import { checkTiming, inWords, startingAnswers } from './storyCheck.ts';

/**
 * Reading the Risks tab without experience. The research writes each risk and sell signal as one sentence; here each
 * gets what a beginner is missing: what kind of risk it is (and what that kind usually does to a stock), and where
 * you would see a sell signal happen. Nothing is added about the company itself, and a sentence we can't place gets
 * no label rather than a wrong one.
 */
export type RiskKind =
  | 'customers' | 'rivals' | 'economy' | 'rules' | 'people' | 'accounts' | 'debt' | 'dilution' | 'margins'
  | 'price' | 'payout' | 'growth' | 'deals' | 'trading' | 'fading' | 'leaving' | 'returns' | 'weakLink';

export interface RiskInfo {
  id: RiskKind;
  label: string;
  /** What this kind of risk usually does. */
  means: string;
  /** What to look for. */
  look: string;
  /** The report's own numbers that help answer `look`, most telling first. */
  numbers?: MetricKey[];
  /** These numbers measure the risk itself, so their grade says whether it already shows. */
  measured?: true;
}

export const RISK_KINDS: Record<RiskKind, RiskInfo> = {
  customers: {
    id: 'customers', label: 'Leans on a few',
    means: 'When a few customers or partners bring in much of the money, losing one can cut sales overnight, even if the company did nothing wrong.',
    look: 'Is the biggest one’s share going down over the years? Shrinking is good.',
  },
  rivals: {
    id: 'rivals', label: 'Competition',
    means: 'If others can offer the same thing, they can pull customers away or force prices down. Then profits stop growing, even when sales don’t.',
    look: 'Do customers have a reason to stay? Steady or rising margins are a good sign.',
    numbers: ['grossMargin'],
  },
  economy: {
    id: 'economy', label: 'Outside its control',
    means: 'The economy, prices of materials, tariffs or exchange rates move its results. Good companies usually recover, but the bad years can last, and the stock often falls first.',
    look: 'Has it stayed profitable in earlier bad years, and does it have cash to wait?',
    numbers: ['netCash'],
  },
  rules: {
    id: 'rules', label: 'Rules can change',
    means: 'A government or regulator decides something the business depends on. It’s hard to predict, and it can change a lot at once.',
    look: 'How much of its sales depends on this one rule?',
  },
  people: {
    id: 'people', label: 'The people in charge',
    means: 'You trust these people with your money for ten years or more. If they leave, sell, pay themselves too much or answer to nobody, you can’t do much about it.',
    look: 'Do they still own a lot of it, and is it clear who comes next?',
    numbers: ['insiderOwnership'],
  },
  accounts: {
    id: 'accounts', label: 'How solid the numbers are',
    means: 'Weak checks on the books, or profit that looks better than it is, mean the other numbers may be wrong too.',
    look: 'Has the company said it fixed the problem? Until then, be more careful with everything else.',
  },
  debt: {
    id: 'debt', label: 'Cash and debt',
    means: 'A company that runs short of cash has to borrow more or sell new shares, often at the worst moment.',
    look: 'Does it bring in more cash than it spends?',
    numbers: ['netCash', 'freeCashFlow'], measured: true,
  },
  dilution: {
    id: 'dilution', label: 'Your slice gets smaller',
    means: 'Each new share the company hands out makes yours a smaller part of the business. A few percent a year adds up over ten years.',
    look: 'Is the number of shares steady?',
    numbers: ['shareCount'], measured: true,
  },
  margins: {
    id: 'margins', label: 'Thin or falling margins',
    means: 'When only a little of each sale is left as profit, a small rise in costs can wipe out much of it.',
    look: 'Is the part it keeps of each sale going up or down over the years?',
    numbers: ['grossMargin'], measured: true,
  },
  price: {
    id: 'price', label: 'A high price',
    means: 'The stock already expects good news. Even a decent year can disappoint and push it down, and a high price leaves less room to grow.',
    look: 'Would you still like it if growth were half as fast?',
    numbers: ['peRatio', 'priceToFcf'], measured: true,
  },
  payout: {
    id: 'payout', label: 'Little left to grow with',
    means: 'Money paid out as dividends can’t build new business. That can be a fine, steady stock, but 100-baggers usually put most of their profit back in.',
    look: 'How much of the profit stays in the company?',
  },
  growth: {
    id: 'growth', label: 'Slow or fading growth',
    means: 'To reach 100×, profits have to grow fast for many years. One slow year happens to good companies; several in a row change the story.',
    look: 'Is there a clear reason it should pick up, with a date you can check?',
    numbers: ['revenueGrowth'], measured: true,
  },
  deals: {
    id: 'deals', label: 'Buying other companies',
    means: 'Growing by buying can work well, but paying too much for one bad company can undo years of good ones.',
    look: 'Did the earlier purchases earn their money back?',
    numbers: ['roic'],
  },
  trading: {
    id: 'trading', label: 'Hard to buy and sell',
    means: 'Few shares change hands, so the price can jump a lot on a quiet day, and you may not get the price you see. It says little about the business.',
    look: 'If you buy or sell, set the price yourself (a “limit order”).',
  },
  fading: {
    id: 'fading', label: 'The need could fade',
    means: 'A new way of doing the same job can make a good product unnecessary. It often starts slowly, so sales can look fine for years before they drop.',
    look: 'Are sales still growing, and does it sell the new way too?',
    numbers: ['revenueGrowth'],
  },
  leaving: {
    id: 'leaving', label: 'Customers can walk away',
    means: 'When customers can stop at short notice, sales can drop within months of a bad year or a better offer.',
    look: 'Do most customers come back every year? Companies that keep them usually say so in their results.',
  },
  returns: {
    id: 'returns', label: 'Earns little on its money',
    means: 'A company grows by putting its profit back to work. If each dollar put back earns little, growing takes a lot of money and a lot of time.',
    look: 'Does it earn more than about $15 a year on each $100 it puts in?',
    numbers: ['roic'], measured: true,
  },
  weakLink: {
    id: 'weakLink', label: 'One weak link',
    means: 'When a lot runs through one factory or a few suppliers, one problem there can stop sales, however much customers want the product.',
    look: 'Is there a second factory or supplier it could switch to?',
  },
};

/**
 * What each kind sounds like. Research puts its main point first, so the earliest match wins, and a word that only
 * turns up late in the sentence doesn't count.
 */
const MAIN_POINT = 64;
const SOUNDS: [RiskKind, RegExp][] = [
  ['accounts', /\baccounting[- ]controls?\b|\binternal (accounting )?controls\b|\bofficial profit\b|\bprofit is flattered\b|\brestate(s|d|ment)?\b/],
  ['customers', /\b(one|two|three|four|five|ten) (big |unnamed |large |top |single )?(customers?|clients?|suppliers?|resellers?)\b(?! makes?\b)|\b(customers|clients|agencies|resellers) (was|were|is|are|make up) (over |about |almost |nearly )?\d+%|\b(biggest|largest) (customer|client)\b|\bcustomer with\b|\bconcentrated: |\bdepends on (one|a few|two|three)\b|\d+% of (gross )?(profit|sales|revenue) depends on\b|\b(vendor|supplier|customer) contracts can\b/],
  ['weakLink', /\b(one|a single|its only) (factory|plant|warehouse|supplier)\b|\bsingle-source\b|\bsells \w+ made by\b/],
  // Before rivals: "AI could shrink demand" is about the need itself, "AI may make it cheap and common" about rivals.
  ['fading', /\b(ai|cloud|software|apps?|streaming|online)\b.{0,50}\b(shrink|reduce|cut|replace)\b|\b(shrink|reduce) (the )?(demand|need)\b|\bwave may fade\b|\bonce most\b|\bniche\b.{0,80}\breplace\b|\bold(er)? (product|technology)\b.{0,30}\b(replaced|retired)\b/],
  ['rivals', /\brivals?\b|\bcompet(e|es|ing|ition|itors?|itive)\b|\bcould copy\b|\beasy to copy\b|\bcopied\b|\bbuild (their|its) own\b|\bhalf the market\b|\bis now sold by\b|\bai (may|could)\b|\bcould launch\b|\bcutting (fees|prices)\b|\bclients to their own\b/],
  ['economy', /\bcyclical\b|\brecessions?\b|\btariffs?\b|\bhousing\b|\bstock markets?\b|\bweak market\b|\bcurrenc(y|ies)\b|\b(milk|gold|oil|metal|commodity) prices\b|\bbudgets\b|\bbudget cuts\b|\btrading volumes\b|\bconstruction\b|\bconcentrated in\b|\bprofits swing\b/],
  ['rules', /\bfda\b|\bregulat\w+|\bfederal (student )?aid\b|\bnew federal\b|\brules on\b|\blegal limit\b/],
  ['people', /\bfounders?\b|\bfounding family\b|\bfamily (decides|control)\b|\bcontrolled company\b|\bceo\b|\bchairman\b|\binsiders\b|\bkey-person\b|\bleadership\b|\bsuccession\b|\b(managers|management|executives|directors|bosses)( and (managers|executives|directors))? (own|owns|sold|sell|have sold)\b/],
  ['dilution', /\bshares outstanding (grew|rose)\b|\bshare count (keeps )?(rising|grew|rose|has (grown|risen))\b|\bstock options add\b|\b(new|more) shares\b|\bdilut(es?|ed|ion)\b/],
  ['debt', /\bnet debt\b|\bbank (debt|loans?)\b|\bdebt (from|of)\b|\b(heavy|high|rising|too much|lots of|a lot of) debt\b|\bborrow(s|ed|ing)\b|\bowes?\b|\bunder \$\w+ of cash\b|\bswallow cash\b|\bspare cash was only\b|\bthan it earns in cash\b|\bthin cash\b|\bburn(s|ing) cash\b/],
  ['margins', /\bmargins?\b|\bof every (\$|£|€)|\bfees? per\b|\bwages?\b|\bmarketing eats\b/],
  ['price', /\bexpensive: |\bvery expensive\b|\bpriced (richly|for)\b|\btimes (its |last year's |yearly )?(profit|earnings|spare cash|free cash flow)\b|\d ?[×x] (its |last year's |yearly )?(profit|earnings|spare cash|free cash flow)\b|\bprice (nearly|already)\b/],
  ['payout', /\b(pays|paid|paying) out\b|\b(cash|profit) is paid out\b/],
  ['deals', /\bgrowth is bought\b|\b(biggest|expensive|group) deal\b|\bbought (businesses|in 20\d\d)\b/],
  ['returns', /\breturns? on (invested )?capital\b.{0,30}\b(only|low|below|under|fell|fallen|falling|dropped|slipped)\b/],
  ['leaving', /\b(customers|clients|subscribers|users)\b.{0,15}\b(can|could|may) (cancel|leave|walk away|stop)\b|\b(removed|lost) [\d,]+ (customers|clients|subscribers|users)\b|\bcustomers leaving\b/],
  ['growth', /\bgrowth (is|has|stalled|slowed|depends)\b|\bno growth\b|\bslow-growing\b|\bsales grew only\b|\b(sales|revenue|profits?|profit per share) (have |has )?(grown|grew|grows?|rose|risen) only\b|\bmature business\b|\bprofit barely\b|\bprofits are falling\b|\bprofit warnings?\b|\bsales (in \S+ )?fell\b|\bbacklog fell\b|\bforecast was cut\b|\bsmall niche\b/],
  ['trading', /\bfloat freely\b|\bfree float\b|\btrades? freely\b|\bfreely traded\b|\bthin trading\b/],
];

/** What kind of risk a sentence describes, or null when it isn't clear. */
export function riskKind(text: string): RiskInfo | null {
  const t = text.toLowerCase().replace(/’/g, "'");
  let best: { id: RiskKind; at: number } | null = null;
  for (const [id, re] of SOUNDS) {
    const at = t.search(re);
    if (at >= 0 && at <= MAIN_POINT && (!best || at < best.at)) best = { id, at };
  }
  return best && RISK_KINDS[best.id];
}

/** What the company's own numbers say about a kind of risk. */
export interface RiskNumbers {
  metrics: Metric[];
  /** Whether the risk already shows, when these numbers measure it; null when they only help you judge. */
  line: string | null;
}

export function riskNumbers(kind: RiskInfo, r: Pick<Report, 'sections'>): RiskNumbers | null {
  const all = r.sections.flatMap((s) => s.metrics);
  const metrics = (kind.numbers ?? []).flatMap((k) => all.find((m) => m.key === k && m.value !== null) ?? []);
  if (!metrics.length) return null;
  const weak = metrics.filter((m) => m.grade === 'bad').length;
  const strong = metrics.filter((m) => m.grade === 'good').length;
  const line = !kind.measured ? null
    : weak === metrics.length ? 'it already shows in the numbers.'
    : weak ? 'it partly shows in the numbers already.'
    : strong === metrics.length ? 'it doesn’t show in the numbers so far.'
    : 'okay so far, not strong. Worth watching.';
  return { metrics, line };
}

/** Where you'd see a sell signal (or a "must go right") happen. */
export type SignalPlace = 'results' | 'dealings' | 'news';
export const SIGNAL_PLACES: Record<SignalPlace, { label: string; how: string }> = {
  results: { label: 'In its results', how: 'Companies publish results every 3 or 6 months. Look for the newest report on the company’s own “Investors” page.' },
  dealings: { label: 'When insiders trade', how: 'On most exchanges, bosses and big owners must report when they buy or sell. Search the ticker plus “insider trades”.' },
  news: { label: 'In the news', how: 'It can come any day, as a company announcement. No need to look daily: search the company’s name when you do your check-up.' },
};

const SELLS = /\b(sell(s|ing|er)?|sale of|sold)\b/;
const OWNERS = /\b(insiders?|founders?|ceo|executives|managers|bosses|famil(y|ies)|chairman|directors?|stake|blocks?|his shares|mr\.|sells? (more |some |most )?(of )?(his |her |their )?(shares|stock)\b)/;
/** Something that's announced on the day, even when the sentence also names a number. */
const ANNOUNCED = /\b(acquisition paid|deal funded|accounting)\b/;
const MEASURED = /\b(margins?|growth|grows?|sales (fall|falling|grow|stay|keep)|same-store|revenue|profits?|earnings|guidance|backlog|order growth|new orders|share count|new shares|shares? sales|diluted|debt|borrow\w*|cash|dividend|buybacks?|return on|subscriber|flows|fees? per|per principal|principals|numbers?|falling|shrinking|store openings|marketing climbs|recurring|\d+(\.\d+)?%)/;

/** One sentence can name two things ("The dividend is cut or the founder starts selling"): both places, in its order. */
export function signalPlaces(text: string): SignalPlace[] {
  const t = text.toLowerCase().replace(/’/g, "'");
  const out: SignalPlace[] = [];
  // "25% or more" is one amount, not two events.
  // Nor is "the founder or CEO sells": a few words before "or" are still waiting for their verb.
  const whole = t.replace(/^((?:the|a|an) )?(\S+) or (?=(the |a |an )?\S+ (sells?|leaves?|resigns?)\b)/, '$1$2/');
  for (const clause of whole.split(/,? or (?!(?:more|less|better|above|below|higher|lower|two|three)\b)|, and |; /)) {
    const p: SignalPlace = SELLS.test(clause) && OWNERS.test(clause) ? 'dealings' : !ANNOUNCED.test(clause) && MEASURED.test(clause) ? 'results' : 'news';
    if (!out.includes(p)) out.push(p);
  }
  return out;
}

/** Things that are decided or announced on a day, rather than reported on every quarter. */
const DECIDED = /\b(approv\w+|rule|rules|deadline|trial|successor|replacement|stays? in charge|(team|founders?) stays?|must open|gets? permission)\b/;

/**
 * Where you'd see that something which must keep going right still does. Unlike a sell signal it's slow progress, which
 * a company describes in its results, so that's the answer unless it is something decided on a day.
 */
export function goalPlace(text: string): SignalPlace {
  return DECIDED.test(text.toLowerCase()) ? 'news' : 'results';
}

/** Your own check-ups on these points, if you own the stock. */
export interface Watching {
  /** One line on where you stand. */
  line: string;
  due: boolean;
  /** Your latest answers, one per point; null where there is none (or the research changed the list since). */
  keep: (StoryAnswer | null)[];
  rethink: (StoryAnswer | null)[];
}

const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function watching(h: { addedAt: string; storyCheck?: StoryCheck }, r: Pick<Report, 'mustGoRight' | 'killSwitches'>, now = Date.now()): Watching {
  const { due, lastAt, dueInDays } = checkTiming(h, now);
  const answers = startingAnswers(h.storyCheck, r.mustGoRight.length, r.killSwitches.length);
  const all = [...answers.keep, ...answers.rethink];
  const broken = all.filter((a) => a === 'bad').length;
  const unsure = all.filter((a) => a === 'unsure').length;
  const found = !all.some(Boolean) ? '' : broken ? `${broken} of ${all.length} had broken` : unsure ? `${unsure} of ${all.length} to find out` : 'all fine';
  const last = lastAt ? `Last checked ${day(lastAt) === day(new Date(now).toISOString()) && now - Date.parse(lastAt) < 864e5 ? 'today' : day(lastAt)}${found ? `: ${found}` : ''}.` : 'You haven’t checked these yet.';
  return { line: `${last} ${due ? (lastAt ? 'The next check is due now.' : 'The first is due now.') : `${lastAt ? 'Next' : 'First'} check ${inWords(dueInDays)}.`}`, due, ...answers };
}
