import { beforeEach, describe, expect, it } from 'vitest';
import { finishIntro, introOpen, INTRO_STEPS, reopenIntro, stepAt } from './intro.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

describe('intro tour', () => {
  beforeEach(() => mem.clear());

  it('shows on first visit and stays closed once finished', () => {
    expect(introOpen()).toBe(true);
    finishIntro(123);
    expect(introOpen()).toBe(false);
    expect(mem.get('hb.introSeenAt')).toBe('123');
  });

  it('can be reopened from Setup and closed again', () => {
    finishIntro();
    reopenIntro();
    expect(introOpen()).toBe(true);
    finishIntro();
    expect(introOpen()).toBe(false);
  });

  it('clamps steps and knows the first and last page', () => {
    expect(stepAt(-3)).toMatchObject({ index: 0, first: true, last: false });
    expect(stepAt(99)).toMatchObject({ index: INTRO_STEPS.length - 1, last: true });
    expect(stepAt(Number.NaN).index).toBe(0);
  });

  it('ends on the honest risk page, in plain words', () => {
    expect(INTRO_STEPS.at(-1)!.body).toMatch(/not advice/);
    for (const s of INTRO_STEPS) {
      expect(s.points.length).toBeGreaterThan(0);
      expect(s.title.length).toBeLessThan(50);
    }
    expect(new Set(INTRO_STEPS.map((s) => s.id)).size).toBe(INTRO_STEPS.length);
  });
});
