import { describe, expect, it } from 'vitest';
import { PLAIN_WORDS, findWords, plainWord } from './plainWords.ts';
import { cleanWords, emptyWordsProgress, mergeWords, recordLookup, recordRecall, setKnown, type WordsProgress } from './wordsLog.ts';
import {
  BLANK, WORDS_MIN, WORDS_ROUND, blankOut, buildWordsRound, lastRoundLine, meaningClue, readyToKnow, recallVerdict, roundSize, wordsToAsk,
} from './wordsQuiz.ts';

const at = (day: number) => new Date(Date.UTC(2026, 11, day, 9));
const SENTENCES: Record<string, string> = {
  backlog: 'Its order book grew to $40 million, about a year of sales.',
  'free-cash-flow': 'Free cash flow was positive for the fifth year running.',
  dilution: 'The company sold new shares twice last year.',
  royalty: 'Royalties from licensees make up a fifth of revenue.',
  guidance: 'Management raised its guidance for the year.',
  otc: 'The shares trade over the counter on the OTCQX market.',
};
function withWords(ids: string[], day = 10): WordsProgress {
  let p = emptyWordsProgress();
  ids.forEach((id, i) => { p = recordLookup(p, { id, ticker: 'NWND', reportId: 'r-nwnd', context: SENTENCES[id] }, at(day + i)); });
  return p;
}

describe('do you remember? — building a round', () => {
  it('needs at least 3 words you are still learning, asks at most 5', () => {
    expect(roundSize(withWords(['backlog', 'dilution']))).toBe(0);
    expect(buildWordsRound(withWords(['backlog', 'dilution']), { seed: 1 })).toEqual([]);
    const three = withWords(['backlog', 'dilution', 'guidance']);
    expect(roundSize(three)).toBe(WORDS_MIN);
    expect(roundSize(setKnown(three, 'guidance', true, at(20)))).toBe(0);
    const six = withWords(Object.keys(SENTENCES));
    expect(buildWordsRound(six, { seed: 1 })).toHaveLength(WORDS_ROUND);
  });

  it('every question has 4 different answers with the right one among them, and never gives the word away', () => {
    const p = withWords(Object.keys(SENTENCES));
    for (let seed = 1; seed < 40; seed++) {
      for (const q of buildWordsRound(p, { seed })) {
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.word);
        expect(q.prompt).not.toMatch(new RegExp(plainWord(q.word)!.label, 'i'));
        expect(findWords(q.prompt).some((h) => h.id === q.word)).toBe(false);
        // A wrong answer is never a word the clue itself mentions
        const named = new Set(findWords(q.prompt).map((h) => h.id));
        expect(q.options.filter((o) => o !== q.word && named.has(o))).toEqual([]);
      }
    }
  });

  it('uses the sentence you met the word in, blanked out, for some questions', () => {
    const p = withWords(Object.keys(SENTENCES));
    const qs = buildWordsRound(p, { seed: 7 });
    const s = qs.filter((q) => q.kind === 'sentence');
    expect(s.length).toBeGreaterThan(0);
    for (const q of s) {
      expect(q.prompt).toContain(BLANK);
      expect(q.context).toBe(SENTENCES[q.word]);
    }
    expect(blankOut('Its order book grew; the backlog is large.', 'backlog')).toBe(`Its ${BLANK} grew; the ${BLANK} is large.`);
    expect(blankOut('Nothing here.', 'backlog')).toBeNull();
  });

  it('meaning clues drop the sentence that names the word ("Also called the order book")', () => {
    expect(meaningClue(plainWord('backlog')!)).not.toMatch(/order book/i);
    expect(meaningClue(plainWord('licensing')!)).not.toMatch(/licensee/i);
    for (const w of PLAIN_WORDS) {
      const clue = meaningClue(w);
      expect(clue.length).toBeGreaterThan(10);
      expect(findWords(clue).some((h) => h.id === w.id)).toBe(false);
    }
  });

  it('wrong answers come from your other words first', () => {
    const p = withWords(Object.keys(SENTENCES));
    const yours = new Set(Object.keys(SENTENCES));
    for (const q of buildWordsRound(p, { seed: 3 })) {
      expect(q.options.filter((o) => yours.has(o)).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('missed words come first, then new ones, then rested ones; recent right answers wait', () => {
    let p = withWords(['backlog', 'dilution', 'guidance', 'royalty', 'otc', 'free-cash-flow']);
    p = recordRecall(p, [{ id: 'backlog', right: true }, { id: 'dilution', right: false }, { id: 'guidance', right: true }], at(20));
    p = recordRecall(p, [{ id: 'guidance', right: true }], at(26));
    const order = wordsToAsk(p, at(27)).map((l) => l.id);
    expect(order[0]).toBe('dilution');
    expect(order.slice(1, 4).sort()).toEqual(['free-cash-flow', 'otc', 'royalty']);
    expect(order.slice(4)).toEqual(['backlog', 'guidance']); // backlog rested 7 days, guidance asked yesterday
    expect(buildWordsRound(p, { seed: 2, now: at(27) }).find((q) => q.word === 'dilution')?.missedBefore).toBe(true);
  });
});

describe('do you remember? — keeping your answers', () => {
  it('counts right answers in a row and resets on a miss; offers "I know this word" after 2 in a row', () => {
    let p = withWords(['backlog', 'dilution', 'guidance']);
    p = recordRecall(p, [{ id: 'backlog', right: true }, { id: 'dilution', right: false }], at(20));
    expect(p.recall!.backlog).toMatchObject({ right: true, streak: 1 });
    expect(p.recall!.dilution).toMatchObject({ right: false, streak: 0 });
    expect(readyToKnow(p, ['backlog', 'dilution'])).toEqual([]);
    p = recordRecall(p, [{ id: 'backlog', right: true }, { id: 'dilution', right: true }], at(24));
    expect(p.recall!.backlog!.streak).toBe(2);
    expect(p.recall!.dilution!.streak).toBe(1);
    expect(readyToKnow(p, ['backlog', 'dilution'])).toEqual(['backlog']);
    expect(readyToKnow(setKnown(p, 'backlog', true, at(25)), ['backlog'])).toEqual([]);
    expect(p.lastRound).toEqual({ at: at(24).toISOString(), right: 2, total: 2 });
  });

  it('survives storage and merges across devices (the later answer wins)', () => {
    const base = withWords(['backlog', 'dilution', 'guidance']);
    const phone = recordRecall(base, [{ id: 'backlog', right: false }], at(20));
    const laptop = recordRecall(base, [{ id: 'backlog', right: true }, { id: 'guidance', right: true }], at(22));
    const m = mergeWords(phone, laptop);
    expect(m.recall!.backlog!.right).toBe(true);
    expect(m.recall!.guidance).toBeTruthy();
    expect(m.lastRound!.at).toBe(at(22).toISOString());
    expect(mergeWords(laptop, phone)).toEqual(m);
    expect(cleanWords(JSON.parse(JSON.stringify(m)))).toEqual(m);
    const bad = cleanWords({ ...m, recall: { nope: { at: at(1).toISOString(), right: true, streak: 1 }, backlog: { at: 'x', right: true } }, lastRound: { at: at(1).toISOString(), right: 9, total: 3 } });
    expect(bad.recall).toBeUndefined();
    expect(bad.lastRound).toBeUndefined();
  });

  it('end-of-round copy encourages, never grades you as an investor or hurries you', () => {
    for (const [r, t] of [[0, 5], [2, 5], [3, 5], [5, 5], [1, 3]] as const) {
      const v = recallVerdict(r, t);
      expect(`${v.title} ${v.body}`).not.toMatch(/buy|sell|invest|fail|bad|wrong|!|now/i);
    }
    let p = withWords(['backlog', 'dilution', 'guidance']);
    expect(lastRoundLine(p)).toBeNull();
    p = recordRecall(p, [{ id: 'backlog', right: false }, { id: 'dilution', right: true }, { id: 'guidance', right: true }], at(20));
    expect(lastRoundLine(p)).toBe('Last time: 2 of 3 remembered · 1 to look at again');
  });
});
