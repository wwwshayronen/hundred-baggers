import { describe, expect, it } from 'vitest';
import { LEARN_SECTIONS } from './learn.ts';
import { PLAIN_WORDS, countWords, findWords, markWords, plainWord, sentenceAround } from './plainWords.ts';

const ids = (t: string) => findWords(t).map((h) => h.id);
const learnIds = new Set(LEARN_SECTIONS.flatMap((s) => s.terms.map((t) => t.id)));

describe('plain words', () => {
  it('finds the longest word where two overlap', () => {
    expect(ids('Gross margin is 71% and the margin keeps rising.')).toEqual(['gross-margin', 'margin']);
    expect(ids('Free cash flow turned positive; cash flow from deals did not.')).toEqual(['free-cash-flow', 'cash-flow']);
    expect(ids('Its order book hit a record.')).toEqual(['backlog']);
  });

  it('matches plurals and word edges only', () => {
    expect(ids('Royalties from licensees')).toEqual(['royalty', 'licensing']);
    expect(ids('marginal gains, a premarket move, hand-margin')).toEqual([]);
    expect(ids('Two analysts follow it; insiders own 14%.')).toEqual(['analyst', 'insider']);
  });

  it('acronyms only light up in capitals', () => {
    expect(ids('Listed on AIM, filed with the SEC, trades OTCQX')).toEqual(['aim', 'sec', 'otc']);
    expect(ids('We aim to sell a sec later')).toEqual([]);
    expect(ids('Sold over-the-counter')).toEqual(['otc']);
  });

  it('marks only the first time a word appears in a group', () => {
    const [a, b] = markWords(['Margin went up. Margin is key.', 'The margin and the backlog.']);
    expect(a!.filter((s) => s.word).map((s) => s.word)).toEqual(['margin']);
    expect(b!.filter((s) => s.word).map((s) => s.word)).toEqual(['backlog']);
    expect(a!.map((s) => s.text).join('')).toBe('Margin went up. Margin is key.');
    expect(b!.map((s) => s.text).join('')).toBe('The margin and the backlog.');
  });

  it('skips words you already know and keeps plain text intact', () => {
    const [segs] = markWords(['A record backlog and rising dividends.'], { skip: ['backlog'] });
    expect(segs!.filter((s) => s.word).map((s) => s.word)).toEqual(['dividend']);
    expect(markWords([''])).toEqual([[{ text: '' }]]);
    expect(markWords(['Nothing to explain here.'])).toEqual([[{ text: 'Nothing to explain here.' }]]);
  });

  it('gives each word the sentence it sits in', () => {
    const t = 'It started in 1960. The order book hit a record $72.4M in November. Shares rose.';
    const [segs] = markWords([t]);
    expect(segs!.find((s) => s.word)?.context).toBe('The order book hit a record $72.4M in November.');
    expect(sentenceAround('Backlog grew', 0, 7)).toBe('Backlog grew');
  });

  it('finds the words real research uses', () => {
    const t = 'Profit swung hard because this is a lumpy, cyclical concrete business. Free cash flow over the last year was negative, and the company reports weaknesses in its accounting controls. About 19× the last 12 months’ profit.';
    expect(ids(t)).toEqual(['cyclical', 'cyclical', 'free-cash-flow', 'controls']);
    expect(countWords([t])).toBe(3);
  });

  it('every word is explained plainly and points to real places', () => {
    const seen = new Set<string>();
    for (const w of PLAIN_WORDS) {
      expect(seen.has(w.id)).toBe(false);
      seen.add(w.id);
      expect(plainWord(w.id)).toBe(w);
      expect(w.meaning.length).toBeGreaterThan(30);
      expect(w.meaning.length).toBeLessThan(220);
      if (w.learn) expect(learnIds.has(w.learn)).toBe(true);
      // Explanations, never advice.
      expect(`${w.meaning} ${w.why ?? ''}`).not.toMatch(/\b(buy it|sell it|you should|must buy|guaranteed)\b/i);
      for (const m of w.match) expect(() => new RegExp(m.replace(/^=/, ''))).not.toThrow();
    }
  });
});

describe('plain words — verbs that look like nouns', () => {
  it('“the market values it” is not a market value', () => {
    expect(ids('The market values peers at 8× sales; its market value is $640M.')).toEqual(['market-cap']);
  });
});

describe('plain words — phrases', () => {
  it('“subscription revenue” is one word to explain, not two touching links', () => {
    expect(ids('Almost all of it is subscription revenue.')).toEqual(['recurring']);
  });
  it('selling new shares is dilution, said plainly — and only with “new”', () => {
    expect(ids('It pays its bills by selling new shares.')).toEqual(['dilution']);
    expect(ids('It sold new shares four times in two years.')).toEqual(['dilution']);
    expect(ids('The founder sold shares last year.')).toEqual([]);
  });
});

describe('plain words — same spelling, different meaning', () => {
  it('a quarter of something is a fraction, not three months', () => {
    expect(ids('A founder who still owns over a quarter of it.')).toEqual([]);
    expect(ids('Insiders own about a quarter and the CEO 16%.')).toEqual(['insider']);
    expect(ids('OTC Link, about a quarter of sales.')).toEqual(['otc']);
    expect(ids('The shares are down about a quarter this year.')).toEqual([]);
    expect(ids('Three quarters of revenue is recurring.')).toEqual(['revenue']);
  });

  it('still explains a quarter that is three months', () => {
    expect(ids('Sales rose 37% last quarter.')).toEqual(['quarter']);
    expect(ids('It pays $0.30 a quarter.')).toEqual(['quarter']);
    expect(ids('Growth slowed in the third quarter of 2026.')).toEqual(['quarter']);
    expect(ids('Sales grew for 28 quarters in a row.')).toEqual(['quarter']);
    expect(ids('A $1.6M tax bill in one quarter.')).toEqual(['quarter']);
    expect(ids('Diluted shares in the last quarter of each year.')).toEqual(['dilution', 'quarter']);
    expect(ids('A founder who owns three-quarters of it.')).toEqual([]);
  });

  it('other look-alikes', () => {
    expect(ids('The outlook for hydrogen is uncertain; the company cut its outlook.')).toEqual(['guidance']);
    expect(ids('Orders are a proxy for demand. In the 2025 proxy, the CEO held 17%.')).toEqual(['proxy']);
    expect(ids('It spends a lot to acquire new customers.')).toEqual([]);
    expect(ids('It acquired NeoVAD in France; serial acquirers can overpay.')).toEqual(['acquisition', 'acquisition']);
    expect(ids('The stakes are high. Danone sold its 23% stake.')).toEqual(['stake']);
  });
});
