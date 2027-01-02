import type { Grade, Section, SectionId } from '@hb/shared';

/**
 * "The five answers" at the top of the Numbers tab: how the research judged each question, and which one is weakest —
 * so a beginner knows where to look before reading a single number. Pure logic; `FiveAnswers` renders it.
 *
 * It only repeats the research's own grades and words: no new score is made up here.
 */

/** Each question as a thing you can name in a sentence. */
const TOPIC: Record<SectionId, string> = {
  growth: 'growth',
  profitability: 'making real money',
  safety: 'surviving bad times',
  price: 'the price',
  owners: 'the bosses’ own stake',
};

const RANK: Record<Grade, number> = { bad: 0, ok: 1, good: 2 };
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

export interface FiveAnswersSummary {
  /** "The weak spot is growth." */
  headline: string;
  /** "3 strong · 1 okay · 1 weak" */
  tally: string;
  tone: Grade;
  /** The questions the headline is about; their reason shows straight away. Empty when everything is strong. */
  weakest: SectionId[];
}

const join = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function fiveAnswers(sections: Pick<Section, 'id' | 'grade'>[]): FiveAnswersSummary | null {
  if (!sections.length) return null;
  const of = (g: Grade) => sections.filter((s) => s.grade === g);
  const [good, ok, bad] = [of('good'), of('ok'), of('bad')];
  const tally = [[good, 'strong'], [ok, 'okay'], [bad, 'weak']]
    .filter(([list]) => list!.length).map(([list, word]) => `${list!.length} ${word as string}`).join(' · ');

  const lowest = sections.reduce<Grade>((g, s) => (RANK[s.grade] < RANK[g] ? s.grade : g), 'good');
  const weakest = lowest === 'good' ? [] : of(lowest);
  const topics = join(weakest.map((s) => TOPIC[s.id]));
  const n = weakest.length;
  const every = n === sections.length && n > 1;

  let headline: string;
  if (lowest === 'good') headline = 'No weak spots in the numbers.';
  else if (lowest === 'bad') {
    headline = every ? 'Weak on every question.' : n === 1 ? `The weak spot is ${topics}.` : `${COUNT[n] ?? n} weak spots: ${topics}.`;
  } else {
    headline = every ? 'Okay on every question, strong on none.'
      : n <= 2 ? `Nothing weak, but ${topics} ${n === 1 ? 'is' : 'are'} only okay.` : `Nothing weak, but only ${good.length} of ${sections.length} ${good.length === 1 ? 'is' : 'are'} strong.`;
  }
  return { headline, tally, tone: lowest, weakest: weakest.map((s) => s.id) };
}
