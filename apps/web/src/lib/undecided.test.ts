import { describe, expect, it } from 'vitest';
import type { ReportSummary } from '../api/types.ts';
import { catchUp, currentId, startWalk, waitingPicks, walkMinutes, walkSummary, withOutcome, WALK_SIZE } from './undecided.ts';

const now = new Date('2026-12-23T12:00:00');
const r = (id: string, day: number, fitScore: number, status: ReportSummary['status'] = 'new'): ReportSummary => ({
  id, createdAt: `2026-12-${String(day).padStart(2, '0')}T06:00:00`, ticker: id.toUpperCase(), name: `${id} Inc`, oneLiner: '', fitScore, status, days: 1,
});
const list = [r('today', 23, 9), r('a', 20, 5), r('b', 19, 6.2), r('c', 18, 5), r('seen', 17, 8, 'watchlist')];

describe('undecided walk', () => {
  it('takes earlier undecided picks, best fit first, then newest', () => {
    expect(waitingPicks(list, now).map((x) => x.id)).toEqual(['b', 'a', 'c']);
  });

  it('keeps a round small', () => {
    const many = Array.from({ length: 12 }, (_, i) => r(`p${i}`, i + 1, 5));
    expect(startWalk(many, undefined, now).ids).toHaveLength(WALK_SIZE);
  });

  it('brings back picks left for later only when nothing else is waiting', () => {
    expect(startWalk(list, new Set(['b']), now).ids).toEqual(['a', 'c']);
    expect(startWalk(list, new Set(['a', 'b', 'c']), now).ids).toEqual(['b', 'a', 'c']);
  });

  it('moves on after each call, and ignores a double tap', () => {
    const one = withOutcome(startWalk(list, undefined, now), list[2]!, 'passed');
    expect(currentId(one)).toBe('a');
    expect(withOutcome(one, list[2]!, 'passed')).toBe(one);
  });

  it('counts a call made in the full report, and stays put when none was', () => {
    const walk = startWalk(list, undefined, now);
    expect(catchUp(walk, list)).toEqual(walk);
    const bought = list.map((x) => (x.id === 'b' ? { ...x, status: 'added' as const } : x));
    const next = catchUp(walk, bought);
    expect(next.done).toEqual([{ id: 'b', ticker: 'B', name: 'b Inc', outcome: 'added' }]);
    expect(currentId(next)).toBe('a');
  });

  it('drops picks that are gone', () => {
    const walk = withOutcome(startWalk(list, undefined, now), list[2]!, 'later');
    const left = catchUp(walk, list.filter((x) => x.id !== 'b'));
    expect(left).toEqual({ ids: ['a', 'c'], done: [] });
  });

  it('sums up honestly', () => {
    const e = (outcome: 'passed' | 'later') => ({ id: 'x', ticker: 'X', name: 'X', outcome });
    expect(walkSummary([e('passed')], 0).title).toBe('You’re all caught up');
    expect(walkSummary([e('passed'), e('later')], 1)).toEqual({ title: '1 call made', body: expect.stringContaining('1 pick is still waiting') });
    expect(walkSummary([e('later')], 3).title).toBe('Left for later');
    const dig = (ticker: string) => ({ id: ticker, ticker, name: ticker, outcome: 'researching' as const });
    expect(walkSummary([dig('A')], 0).body).toContain('Claude digs into A, and new picks stay paused until you decide on it.');
    expect(walkSummary([dig('A'), dig('B')], 2).body).toMatch(/still waiting.*Claude digs into A and B, and new picks stay paused until you decide on both\./);
    expect(walkSummary([e('passed')], 0).body).not.toContain('paused');
    expect(walkMinutes(1)).toBe('about 1 min');
    expect(walkMinutes(40)).toBe('about 2 min');
  });
});
