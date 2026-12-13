import { describe, expect, it } from 'vitest';
import type { TipAnswer, TipRequest } from '@hb/shared';
import { tipAnswerProblems } from '@hb/shared/research';
import { demoTips } from '../api/demoData.ts';
import { answeredText, daysBetween, findTip, isNewAnswer, needsUpdate, notFoundBefore, researchDateLine, orderTips, tipName, tipTitle, tipsLine, todayTipAnswer, waitingText } from './yourTips.ts';

const now = new Date(2026, 11, 10, 20, 0);
const at = (daysAgo: number, hour = 10) => new Date(2026, 11, 10 - daysAgo, hour).toISOString();
const answer = (more: Partial<TipAnswer> = {}): TipAnswer => ({ verdict: 'not-a-fit', answer: 'No.', date: '2026-12-10', ...more });
const tip = (key: string, more: Partial<TipRequest> = {}): TipRequest => ({ key, query: key.toUpperCase(), askedAt: at(1), ...more });

describe('your tips', () => {
  const waiting = tip('wait', { askedAt: at(0) });
  const fresh = tip('fresh', { answer: answer(), answeredAt: at(0, 9) });
  const older = tip('older', { answer: answer(), answeredAt: at(3, 9) });
  const read = tip('read', { answer: answer(), answeredAt: at(0, 8), seenAt: at(0, 12) });

  it('puts new answers first, then waiting, then answers you read', () => {
    expect(orderTips([read, waiting, older, fresh]).map((t) => t.key)).toEqual(['fresh', 'older', 'wait', 'read']);
    expect(isNewAnswer(read)).toBe(false);
    expect(isNewAnswer(waiting)).toBe(false);
  });

  it('sums them up in one line', () => {
    expect(tipsLine([])).toBe('');
    expect(tipsLine([waiting])).toBe('1 waiting');
    expect(tipsLine([fresh, older, waiting, read])).toBe('2 new answers · 1 waiting');
    expect(tipsLine([read, waiting])).toBe('1 waiting · 1 answered');
  });

  it('is honest about how long a request has waited', () => {
    expect(waitingText({ askedAt: at(0) }, now).status).toBe('Asked today');
    expect(waitingText({ askedAt: at(1) }, now).status).toBe('Asked yesterday');
    const long = waitingText({ askedAt: at(4) }, now);
    expect(long.status).toBe('Asked 4 days ago');
    expect(long.detail).toMatch(/most-asked first/);
    expect(daysBetween('not a date', now)).toBe(0);
  });

  it('says when it was answered, falling back to the research day', () => {
    expect(answeredText(fresh, now)).toBe('Answered today');
    expect(answeredText(tip('x', { answer: answer({ date: '2026-12-08' }) }), now)).toBe('Answered 2 days ago');
  });

  it('names the company the way Claude found it', () => {
    expect(tipTitle(tip('zphr', { query: 'zephyr', answer: answer({ ticker: 'ZPHR', name: 'Zephyr Hydrogen' }) }))).toBe('ZPHR · Zephyr Hydrogen');
    expect(tipTitle(tip('acme', { query: 'Acme' }))).toBe('Acme');
    expect(tipName(tip('zphr', { query: 'zephyr', answer: answer({ name: 'Zephyr Hydrogen' }) }))).toBe('Zephyr Hydrogen');
  });

  it("Today shows the newest unread answer and counts the rest", () => {
    expect(todayTipAnswer([waiting, read])).toBeNull();
    expect(todayTipAnswer([older, waiting, fresh])).toEqual({ tip: fresh, more: 1 });
  });

  it('finds a tip you asked about from a search', () => {
    const z = tip('zephyr-hydrogen', { query: 'Zephyr Hydrogen', answer: answer({ ticker: 'ZPHR', name: 'Zephyr Hydrogen Corp' }) });
    const l = tip('lumen-bio', { query: 'Lumen Bio' });
    expect(findTip('$zphr', [l, z])).toBe(z);
    expect(findTip('hydro', [l, z])).toBe(z);
    expect(findTip('bio', [l, z])).toBe(l);
    expect(findTip('z', [l, z])).toBeUndefined();
    expect(findTip('acme', [l, z])).toBeUndefined();
  });

  it('demo answers read like real ones', () => {
    const answered = demoTips().filter((t) => t.answer);
    expect(answered.length).toBeGreaterThan(0);
    expect(demoTips().some((t) => !t.answer)).toBe(true);
    const notFit = answered.filter((t) => t.answer!.verdict === 'not-a-fit').map((t) => ({ keys: [t.key], ...t.answer! }));
    expect(tipAnswerProblems(notFit)).toEqual([]);
    expect(todayTipAnswer(demoTips())?.tip.key).toBe('zephyr-hydrogen');
  });

  it('offers an update once an answer is older than the reuse window', () => {
    const now = new Date('2026-12-13T10:00:00');
    expect(needsUpdate(tip('a', { answer: answer({ date: '2026-12-01' }) }), now)).toBe(false);
    expect(needsUpdate(tip('a', { answer: answer({ date: '2026-11-15' }) }), now)).toBe(false);
    expect(needsUpdate(tip('a', { answer: answer({ date: '2026-11-01' }) }), now)).toBe(true);
    expect(needsUpdate(tip('a'), now)).toBe(false);
  });

  it('says when the answer was researched', () => {
    const now = new Date('2026-12-13T10:00:00');
    expect(researchDateLine(tip('a', { answer: answer({ date: '2026-11-02' }) }), now)).toBe('Research from November 2, 2026 · 41 days ago');
    expect(researchDateLine(tip('a', { answer: answer({ date: '2026-12-13' }) }), now)).toBe('Research from December 13, 2026 · today');
    expect(researchDateLine(tip('a'), now)).toBe('');
  });

  it('remembers a name Claude could not find', () => {
    const l = tip('lumen', { answer: answer({ verdict: 'not-found' }) });
    const z = tip('zephyr', { answer: answer({ verdict: 'not-a-fit' }) });
    expect(notFoundBefore('lumen', [l, z])).toBe(true);
    expect(notFoundBefore('zephyr', [l, z])).toBe(false);
    expect(notFoundBefore('', [l])).toBe(false);
  });

  it('the demo has an older answer that offers an update', () => {
    expect(demoTips().filter((t) => needsUpdate(t))).toHaveLength(1);
  });
});

