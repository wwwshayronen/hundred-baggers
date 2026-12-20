import { beforeEach, describe, expect, it } from 'vitest';
import {
  EMPTY_LOOK_FOR, cleanLookFor, lookForLine, lookForOf, mergeLookFor, readLookFor, resetLookForCache, sameTraits, saveLookFor, writeLookFor, type LookFor,
} from './lookFor.ts';
import { startLookForSync } from './lookForSync.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const tick = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const at = (iso: string, traits: string[]): LookFor => lookForOf(traits, new Date(iso));

function account(start: unknown = null, { fail = false } = {}) {
  const store = { data: start, saves: 0, fail };
  return {
    store,
    api: {
      lookFor: async () => { if (store.fail) throw new Error('offline'); return store.data; },
      saveLookFor: async (v: LookFor) => { if (store.fail) throw new Error('offline'); store.saves++; store.data = JSON.parse(JSON.stringify(v)); },
    },
  };
}

describe('what you look for', () => {
  beforeEach(() => { mem.clear(); resetLookForCache(); });

  it('reads any saved shape safely: unknown traits dropped, catalogue order, no date = nothing saved', () => {
    expect(cleanLookFor(null)).toEqual(EMPTY_LOOK_FOR);
    expect(cleanLookFor(['moat'])).toEqual(EMPTY_LOOK_FOR);
    expect(cleanLookFor({ traits: ['owners', 'nope', 'growing', 'owners', 3], savedAt: '2026-12-20T10:00:00.000Z' }))
      .toEqual({ traits: ['growing', 'owners'], savedAt: '2026-12-20T10:00:00.000Z' });
    expect(cleanLookFor({ traits: ['moat'], savedAt: 'yesterday' })).toEqual(EMPTY_LOOK_FOR);
    // A clear is kept (it must beat an older choice on another device)
    expect(cleanLookFor({ traits: [], savedAt: '2026-12-20T10:00:00.000Z' }).savedAt).toBe('2026-12-20T10:00:00.000Z');
  });

  it('the newer copy wins, a clear included', () => {
    const old = at('2026-12-01T00:00:00Z', ['moat']);
    const next = at('2026-12-02T00:00:00Z', ['runway', 'owners']);
    const cleared = at('2026-12-03T00:00:00Z', []);
    expect(mergeLookFor(old, next)).toBe(next);
    expect(mergeLookFor(next, old)).toBe(next);
    expect(mergeLookFor(next, cleared)).toBe(cleared);
    expect(mergeLookFor(EMPTY_LOOK_FOR, old)).toBe(old);
    expect(mergeLookFor(old, EMPTY_LOOK_FOR)).toBe(old);
  });

  it('compares picks regardless of order and words a list plainly', () => {
    expect(sameTraits(['owners', 'runway'], ['runway', 'owners'])).toBe(true);
    expect(sameTraits(['owners'], ['runway', 'owners'])).toBe(false);
    expect(lookForLine(['Hard to copy'])).toBe('Hard to copy');
    expect(lookForLine(['A', 'B', 'C'])).toBe('A, B and C');
  });

  it('saving on this device keeps the traits tidy and survives a reload', () => {
    saveLookFor(['owners', 'highRoic', 'runway']);
    resetLookForCache();
    expect(readLookFor().traits).toEqual(['highRoic', 'runway', 'owners']);
  });
});

describe('what you look for, synced with the account', () => {
  beforeEach(() => { mem.clear(); resetLookForCache(); });

  it('the newer of device and account wins, both ways', async () => {
    writeLookFor(at('2026-12-01T00:00:00Z', ['moat']));
    const newer = account(at('2026-12-05T00:00:00Z', ['runway']));
    let stop = startLookForSync(newer.api, 'u1');
    await tick();
    expect(readLookFor().traits).toEqual(['runway']);
    expect(newer.store.saves).toBe(0);
    stop();

    writeLookFor(at('2026-12-09T00:00:00Z', ['owners']));
    const older = account(at('2026-12-05T00:00:00Z', ['runway']));
    stop = startLookForSync(older.api, 'u1');
    await tick();
    expect((older.store.data as LookFor).traits).toEqual(['owners']);
    stop();
  });

  it('saves each change, nothing before the first one, and keeps the device copy when offline', async () => {
    const { api, store } = account();
    const stop = startLookForSync(api, 'u1');
    await tick();
    expect(store.saves).toBe(0);
    saveLookFor(['growing', 'safe']);
    await tick();
    expect((store.data as LookFor).traits).toEqual(['growing', 'safe']);
    store.fail = true;
    saveLookFor([]);
    await tick();
    expect(readLookFor().traits).toEqual([]);
    expect((store.data as LookFor).traits).toEqual(['growing', 'safe']);
    stop();
  });

  it('a different account on this device starts from its own choice (or none)', async () => {
    const first = account();
    let stop = startLookForSync(first.api, 'u1');
    await tick();
    saveLookFor(['moat']);
    await tick();
    stop();
    const second = account(null);
    stop = startLookForSync(second.api, 'u2');
    await tick();
    expect(readLookFor().traits).toEqual([]);
    expect(second.store.saves).toBe(0);
    stop();
  });
});
