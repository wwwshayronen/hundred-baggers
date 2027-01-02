import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_LOOKED, cleanWords, emptyWordsProgress, knownIds, mergeWords, recordLookup, resetWordsCache, retireHint,
  sameWords, setKnown, stillLearning, wordsEmpty, type WordsProgress,
} from './wordsLog.ts';
import { startWordsSync } from './wordsSync.ts';
import { readWords, writeWords } from './wordsLog.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const at = (day: number) => new Date(Date.UTC(2026, 11, day, 9));
const look = (p: WordsProgress, id: string, day: number, ticker = 'NWND') =>
  recordLookup(p, { id, ticker, reportId: `r-${ticker}`, context: `The ${id} grew.` }, at(day));

describe('words you looked up', () => {
  it('keeps the newest first with where you met it, and counts repeat look-ups', () => {
    let p = emptyWordsProgress();
    p = look(p, 'backlog', 1);
    p = look(p, 'revenue', 2, 'KORA');
    p = look(p, 'backlog', 3, 'TIDE');
    expect(p.looked.map((l) => l.id)).toEqual(['backlog', 'revenue']);
    expect(p.looked[0]).toMatchObject({ ticker: 'TIDE', reportId: 'r-TIDE', times: 2, context: 'The backlog grew.' });
    expect(p.hintDone).toBe(at(1).toISOString()); // opening a word retires the hint
  });

  it('ignores words the app doesn’t know and keeps only the most recent', () => {
    expect(look(emptyWordsProgress(), 'not-a-word', 1).looked).toEqual([]);
    const raw = { looked: Array.from({ length: MAX_LOOKED + 10 }, (_, i) => ({ id: 'revenue', at: at(1).toISOString(), times: i })) };
    expect(cleanWords(raw).looked).toHaveLength(1); // one entry per word
  });

  it('"I know this one" stops underlining a word, and undo brings it back', () => {
    let p = look(emptyWordsProgress(), 'backlog', 1);
    p = setKnown(p, 'backlog', true, at(2));
    expect(knownIds(p)).toEqual(['backlog']);
    expect(stillLearning(p)).toEqual([]);
    p = setKnown(p, 'backlog', false, at(3));
    expect(knownIds(p)).toEqual([]);
    expect(stillLearning(p).map((l) => l.id)).toEqual(['backlog']);
  });

  it('cleans whatever was stored: bad fields dropped, long sentences trimmed', () => {
    const p = cleanWords({
      looked: [{ id: 'backlog', at: 'nope' }, { id: 'revenue', at: at(1).toISOString(), times: -3, context: 'x'.repeat(500), ticker: 42 }],
      known: { backlog: { on: true, at: at(1).toISOString() }, fake: { on: true, at: at(1).toISOString() }, revenue: { on: 'yes' } },
      hintDone: 'later',
    });
    expect(p.looked).toHaveLength(1);
    expect(p.looked[0]).toMatchObject({ id: 'revenue', times: 1 });
    expect(p.looked[0]!.context).toHaveLength(280);
    expect(p.looked[0]!.ticker).toBeUndefined();
    expect(Object.keys(p.known)).toEqual(['backlog']);
    expect(p.hintDone).toBeUndefined();
    expect(cleanWords(null)).toEqual(emptyWordsProgress());
  });

  it('merges two devices: latest look-up and latest "I know" win, counts keep the larger, hint stays retired', () => {
    let phone = look(emptyWordsProgress(), 'backlog', 1, 'NWND');
    phone = look(phone, 'backlog', 2, 'NWND'); // times 2
    phone = setKnown(phone, 'revenue', true, at(2));
    let laptop = retireHint(emptyWordsProgress(), at(1));
    laptop = look(laptop, 'backlog', 4, 'TIDE');
    laptop = setKnown(laptop, 'revenue', false, at(5));
    const m = mergeWords(phone, laptop);
    expect(m.looked[0]).toMatchObject({ id: 'backlog', ticker: 'TIDE', times: 2 });
    expect(m.known.revenue).toEqual({ on: false, at: at(5).toISOString() });
    expect(m.hintDone).toBe(at(1).toISOString());
    expect(sameWords(m, mergeWords(laptop, phone))).toBe(true); // order-independent
    expect(wordsEmpty(m)).toBe(false);
  });
});

const tick = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
function account(start: unknown = null) {
  const store = { data: start, saves: 0 };
  return {
    store,
    api: {
      wordsProgress: async () => store.data,
      saveWordsProgress: async (p: WordsProgress) => { store.saves++; store.data = JSON.parse(JSON.stringify(p)); },
    },
  };
}

describe('words sync with the account', () => {
  beforeEach(() => { mem.clear(); resetWordsCache(); });

  it('merges the account’s words with this device’s, then saves each new look-up', async () => {
    writeWords(look(emptyWordsProgress(), 'backlog', 1));
    const { api, store } = account(setKnown(emptyWordsProgress(), 'revenue', true, at(2)));
    const stop = startWordsSync(api, 'u1');
    await tick();
    expect(knownIds(readWords())).toEqual(['revenue']);
    expect((store.data as WordsProgress).looked.map((l) => l.id)).toEqual(['backlog']);
    writeWords(look(readWords(), 'royalty', 3));
    await tick();
    expect((store.data as WordsProgress).looked.map((l) => l.id)).toEqual(['royalty', 'backlog']);
    stop();
  });

  it('a different account on this device starts from its own words', async () => {
    const first = account();
    let stop = startWordsSync(first.api, 'u1');
    await tick();
    writeWords(look(readWords(), 'backlog', 1));
    await tick();
    stop();
    const second = account(null);
    stop = startWordsSync(second.api, 'u2');
    await tick();
    expect(readWords().looked).toEqual([]);
    expect(second.store.saves).toBe(0);
    stop();
  });
});
