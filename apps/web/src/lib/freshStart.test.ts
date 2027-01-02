import { describe, expect, it } from 'vitest';
import { mayRestart } from './freshStart.ts';

describe('starting the app again when its files are gone', () => {
  const now = 1_800_000_000_000;
  it('does it the first time', () => {
    expect(mayRestart(null, now)).toBe(true);
    expect(mayRestart('', now)).toBe(true);
    expect(mayRestart('garbage', now)).toBe(true);
  });
  it('never loops: not again right after', () => {
    expect(mayRestart(String(now - 500), now)).toBe(false);
    expect(mayRestart(String(now - 59_000), now)).toBe(false);
  });
  it('does it again for a later release', () => {
    expect(mayRestart(String(now - 61_000), now)).toBe(true);
  });
  it('isn’t stuck when the phone’s clock moved back', () => {
    expect(mayRestart(String(now + 3_600_000), now)).toBe(true);
  });
});
