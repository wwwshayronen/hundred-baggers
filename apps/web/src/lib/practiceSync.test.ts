import { beforeEach, describe, expect, it } from 'vitest';
import { readPractice, resetPracticeCache, writePractice, type PracticeProgress } from './practice.ts';
import { startPracticeSync } from './practiceSync.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const tick = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const round = (at: number, rounds: number, skill = 'roic'): PracticeProgress =>
  ({ rounds, last: { at, right: 3, total: 5 }, recent: [`q${at}`], skills: { [skill]: { seen: rounds, right: 1 } } });

function account(start: unknown = null, { fail = false } = {}) {
  const store = { data: start, saves: 0, fail };
  return {
    store,
    api: {
      practiceProgress: async () => { if (store.fail) throw new Error('offline'); return store.data; },
      savePracticeProgress: async (p: PracticeProgress) => { if (store.fail) throw new Error('offline'); store.saves++; store.data = JSON.parse(JSON.stringify(p)); },
    },
  };
}

describe('practice sync with the account', () => {
  beforeEach(() => { mem.clear(); resetPracticeCache(); });

  it('merges the account’s rounds with this device’s and saves the result', async () => {
    writePractice(round(100, 1, 'roic'));
    const { api, store } = account(round(200, 2, 'risk'));
    const stop = startPracticeSync(api, 'u1');
    await tick();
    expect(readPractice().rounds).toBe(2);
    expect(Object.keys(readPractice().skills).sort()).toEqual(['risk', 'roic']);
    expect(Object.keys((store.data as PracticeProgress).skills).sort()).toEqual(['risk', 'roic']);
    stop();
  });

  it('saves each new round', async () => {
    const { api, store } = account();
    const stop = startPracticeSync(api, 'u1');
    await tick();
    expect(store.saves).toBe(0); // nothing played: nothing to save
    writePractice({ ...round(300, 1), lastLead: 'r9' });
    await tick();
    expect((store.data as PracticeProgress).lastLead).toBe('r9');
    stop();
  });

  it('a different account on this device starts from its own progress', async () => {
    const first = account();
    let stop = startPracticeSync(first.api, 'u1');
    await tick();
    writePractice(round(100, 4));
    await tick();
    stop();
    const second = account(round(50, 1, 'risk'));
    stop = startPracticeSync(second.api, 'u2');
    await tick();
    expect(readPractice().rounds).toBe(1);
    expect(Object.keys(readPractice().skills)).toEqual(['risk']);
    expect((second.store.data as PracticeProgress).rounds).toBe(1);
    stop();
  });

  it('offline keeps the device copy', async () => {
    writePractice(round(100, 2));
    const { api, store } = account(null, { fail: true });
    const stop = startPracticeSync(api, 'u1');
    await tick();
    expect(readPractice().rounds).toBe(2);
    store.fail = false;
    writePractice(round(150, 3));
    await tick();
    expect((store.data as PracticeProgress).rounds).toBe(3);
    stop();
  });
});
