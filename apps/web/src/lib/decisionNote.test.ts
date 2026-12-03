import { describe, expect, it } from 'vitest';
import { CALL_REASONS, changeOptions, cleanNote, decidedLine, hasReason, MAX_NOTE, toggleReason } from './decisionNote.ts';

describe('decision notes', () => {
  it('toggles reasons as sentences', () => {
    const a = toggleReason('', 'Too risky for me');
    expect(a).toBe('Too risky for me.');
    const b = toggleReason(a, 'I don’t believe the story');
    expect(b).toBe('Too risky for me. I don’t believe the story.');
    expect(hasReason(b, 'too risky for me')).toBe(true);
    expect(toggleReason(b, 'Too risky for me')).toBe('I don’t believe the story.');
    expect(toggleReason('Too risky for me.', 'Too risky for me')).toBe('');
  });

  it('keeps words the user typed', () => {
    expect(toggleReason('Debt worries me', 'Too risky for me')).toBe('Debt worries me. Too risky for me.');
  });

  it('cleans notes', () => {
    expect(cleanNote('  a \n b  ')).toBe('a b');
    expect(cleanNote('x'.repeat(500))).toHaveLength(MAX_NOTE);
  });

  it('describes when the call was made', () => {
    const now = new Date('2026-12-03T12:00:00Z').getTime();
    expect(decidedLine('watchlist', '2026-12-03T08:00:00Z', now)).toBe('On your watchlist today');
    expect(decidedLine('passed', '2026-12-02T08:00:00Z', now)).toBe('You passed yesterday');
    expect(decidedLine('watchlist', '2026-11-20T08:00:00Z', now)).toBe('On your watchlist since Nov 20');
    expect(decidedLine('passed', '2026-11-20T08:00:00Z', now)).toBe('You passed on Nov 20');
    expect(decidedLine('watchlist')).toBe('On your watchlist');
    expect(decidedLine('new')).toBe('');
  });

  it('always lets you change your mind on a soft call', () => {
    expect(changeOptions('watchlist')).toEqual(['add', 'pass']);
    expect(changeOptions('passed')).toEqual(['add', 'watchlist']);
    expect(changeOptions('added')).toEqual([]);
  });

  it('has short one-tap reasons', () => {
    for (const r of [...CALL_REASONS.watchlist, ...CALL_REASONS.pass]) expect(r.length).toBeLessThan(45);
  });
});
