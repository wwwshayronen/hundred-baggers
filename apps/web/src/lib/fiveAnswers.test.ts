import type { Grade, SectionId } from '@hb/shared';
import { describe, expect, it } from 'vitest';
import { fiveAnswers } from './fiveAnswers.ts';

const IDS: SectionId[] = ['growth', 'profitability', 'safety', 'price', 'owners'];
const graded = (...g: Grade[]) => g.map((grade, i) => ({ id: IDS[i]!, grade }));

describe('five answers', () => {
  it('names the one weak spot', () => {
    expect(fiveAnswers(graded('bad', 'good', 'good', 'ok', 'good'))).toEqual({
      headline: 'The weak spot is growth.', tally: '3 strong · 1 okay · 1 weak', tone: 'bad', weakest: ['growth'],
    });
  });

  it('names every weak spot, in the order of the questions', () => {
    const s = fiveAnswers(graded('good', 'bad', 'good', 'bad', 'ok'))!;
    expect(s.headline).toBe('Two weak spots: making real money and the price.');
    expect(s.weakest).toEqual(['profitability', 'price']);
    expect(fiveAnswers(graded('bad', 'good', 'bad', 'good', 'bad'))!.headline)
      .toBe('Three weak spots: growth, surviving bad times and the bosses’ own stake.');
  });

  it('points at the okay ones when nothing is weak', () => {
    expect(fiveAnswers(graded('good', 'good', 'good', 'ok', 'good'))!.headline).toBe('Nothing weak, but the price is only okay.');
    expect(fiveAnswers(graded('ok', 'good', 'good', 'ok', 'good'))!.headline).toBe('Nothing weak, but growth and the price are only okay.');
    expect(fiveAnswers(graded('ok', 'ok', 'good', 'ok', 'good'))!.headline).toBe('Nothing weak, but only 2 of 5 are strong.');
    expect(fiveAnswers(graded('ok', 'ok', 'good', 'ok', 'ok'))!.headline).toBe('Nothing weak, but only 1 of 5 is strong.');
  });

  it('says so when every answer is the same', () => {
    expect(fiveAnswers(graded('good', 'good', 'good', 'good', 'good'))).toMatchObject({ headline: 'No weak spots in the numbers.', tally: '5 strong', weakest: [] });
    expect(fiveAnswers(graded('ok', 'ok', 'ok', 'ok', 'ok'))!.headline).toBe('Okay on every question, strong on none.');
    expect(fiveAnswers(graded('bad', 'bad', 'bad', 'bad', 'bad'))!.headline).toBe('Weak on every question.');
  });

  it('has nothing to say without sections', () => {
    expect(fiveAnswers([])).toBeNull();
  });
});
