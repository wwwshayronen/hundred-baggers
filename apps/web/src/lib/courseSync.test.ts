import { beforeEach, describe, expect, it } from 'vitest';
import { finishLesson, LESSONS, readProgress, resetProgressCache, type CourseProgress } from './course.ts';
import { startCourseSync } from './courseSync.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const [a, b, c] = LESSONS.map((l) => l.id) as [string, string, string];
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A fake account store that merges like Firestore's setDoc(..., { merge: true }). */
function account(start: CourseProgress = {}, { fail = false } = {}) {
  const store = { data: { ...start }, saves: 0, fail };
  return {
    store,
    api: {
      courseProgress: async () => { if (store.fail) throw new Error('offline'); return { ...store.data }; },
      saveCourseProgress: async (p: CourseProgress) => { if (store.fail) throw new Error('offline'); store.saves++; store.data = { ...store.data, ...p }; },
    },
  };
}

describe('course sync with the account', () => {
  beforeEach(() => { mem.clear(); resetProgressCache(); });

  it('brings lessons done on another device here, and sends this device’s lessons up', async () => {
    finishLesson(a, true, 100);
    const { api, store } = account({ [b]: { doneAt: 50, firstTry: false } });
    const stop = startCourseSync(api, 'u1');
    await tick(); await tick();
    expect(Object.keys(readProgress()).sort()).toEqual([a, b].sort());
    expect(Object.keys(store.data).sort()).toEqual([a, b].sort());
    stop();
  });

  it('pushes each newly finished lesson', async () => {
    const { api, store } = account();
    const stop = startCourseSync(api, 'u1');
    await tick();
    finishLesson(c, true, 200);
    await tick(); await tick();
    expect(store.data[c]).toEqual({ doneAt: 200, firstTry: true });
    stop();
  });

  it('a different account on the same device starts from its own progress', async () => {
    finishLesson(a, true, 100);
    const first = account();
    let stop = startCourseSync(first.api, 'u1');
    await tick(); await tick();
    stop();
    const second = account({ [b]: { doneAt: 10, firstTry: true } });
    stop = startCourseSync(second.api, 'u2');
    await tick(); await tick();
    expect(Object.keys(readProgress())).toEqual([b]);
    expect(second.store.data[a]).toBeUndefined();
    stop();
  });

  it('keeps working on the device when the account can’t be reached', async () => {
    const { api } = account({}, { fail: true });
    const stop = startCourseSync(api, 'u1');
    await tick();
    finishLesson(a, false, 100);
    await tick();
    expect(readProgress()[a]).toEqual({ doneAt: 100, firstTry: false });
    stop();
  });
});
