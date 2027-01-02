import { describe, expect, it } from 'vitest';
import type { Chapter, ChecklistItem, Section } from '@hb/shared';
import { FIT_BANDS, fitAverage, fitBand, changeSource, fitBandCounts, fitChanges, fitDiff, fitDrivers, fitLabel, fitAsOf, fitMove, fitPct, fitRank } from './fitExplain.ts';

const check = (key: string, status: ChecklistItem['status'], label = key): ChecklistItem => ({ key, label, status, note: `${key} note` });
const section = (id: Section['id'], grade: Section['grade']): Section => ({ id, title: `${id}?`, verdict: `${id} verdict`, grade, metrics: [] });
const ch = (day: number, date: string, scoreChange = 0): Chapter => ({ day, date, title: `Day ${day}`, body: '', findings: [], scoreChange });

describe('fitBand', () => {
  it('puts scores in the band the ring colours agree with', () => {
    expect(fitBand(8.4).label).toBe('A rare fit');
    expect(fitBand(8).label).toBe('A rare fit');
    expect(fitBand(7.8).label).toBe('A good fit');
    expect(fitBand(5.6).label).toBe('A partial fit');
    expect(fitBand(4.9).tone).toBe('bad');
    expect(fitBand(-1).label).toBe('A weak fit');
  });
  it('never reads as advice or a price call', () => {
    for (const b of FIT_BANDS) expect(`${b.label} ${b.line}`).not.toMatch(/\b(buy|sell|price will|go up|guarantee|sure)\b/i);
  });
});

describe('fitDrivers', () => {
  const report = {
    checklist: [check('smallCap', 'pass'), check('runway', 'unclear'), check('highRoic', 'pass'), check('moat', 'fail'), check('valuation', 'pass')],
    sections: [section('growth', 'ok'), section('profitability', 'good'), section('safety', 'bad'), section('price', 'bad'), section('owners', 'good')],
  };
  const d = fitDrivers(report);

  it('lifts are passes first, then strong sections', () => {
    expect(d.lifts.map((x) => x.key)).toEqual(['smallCap', 'highRoic', 'valuation', 'owners']);
    expect(d.lifts.every((x) => x.tone === 'good')).toBe(true);
  });
  it('holds are fails and weak sections first, then not proven yet', () => {
    expect(d.holds.map((x) => `${x.key}:${x.status}`)).toEqual(['moat:Fails', 'safety:Weak', 'price:Weak', 'runway:Not proven yet']);
  });
  it('leaves out a section its checklist twin already says the same way', () => {
    // profitability (good) = highRoic (pass) → shown once; price (bad) ≠ valuation (pass) → both shown.
    expect(d.lifts.some((x) => x.key === 'profitability')).toBe(false);
    expect(d.holds.some((x) => x.key === 'price')).toBe(true);
    // growth (so-so) = runway (not proven yet): both 'ok' → shown once, as the checklist line.
    expect(d.holds.some((x) => x.key === 'growth')).toBe(false);
  });
  it('points each driver at its spot in the report', () => {
    const moat = d.holds.find((x) => x.key === 'moat')!;
    expect([moat.tab, moat.focus, moat.detail]).toEqual(['story', 'check-moat', 'moat note']);
    const safety = d.holds.find((x) => x.key === 'safety')!;
    expect([safety.tab, safety.focus, safety.detail]).toEqual(['numbers', 'section-safety', 'safety verdict']);
  });
  it('a weak section and a failed twin are one line, not two', () => {
    const r = fitDrivers({ checklist: [check('ownerOperator', 'fail')], sections: [section('owners', 'ok')] });
    expect(r.holds.map((x) => x.key)).toEqual(['ownerOperator']);
  });
  it('handles a report with nothing to say', () => {
    expect(fitDrivers({ checklist: [], sections: [] })).toEqual({ lifts: [], holds: [] });
  });
});

describe('fitRank', () => {
  const others = [6.1, 7.0, 7.8, 8.4, 5.2].map((fitScore, i) => ({ id: `o${i}`, fitScore }));
  it('counts companies below, and ties at one decimal', () => {
    const r = fitRank({ id: 'me', fitScore: 7.81 }, [...others, { id: 'me', fitScore: 7.81 }])!;
    expect([r.others, r.higher, r.same]).toEqual([5, 3, 1]);
    expect(r.line).toBe('Higher than 3 of the 5 other companies Claude has researched (1 more score the same).');
  });
  it('says highest / lowest plainly', () => {
    expect(fitRank({ id: 'me', fitScore: 9 }, others)!.line).toBe('The highest of the 6 companies Claude has researched.');
    expect(fitRank({ id: 'me', fitScore: 3 }, others)!.line).toBe('The lowest of the 6 companies Claude has researched.');
  });
  it('says nothing with fewer than 3 others', () => {
    expect(fitRank({ id: 'me', fitScore: 7 }, others.slice(0, 2))).toBeNull();
  });
});

describe('fitMove', () => {
  const now = new Date('2026-12-18T10:00:00Z');
  it('tells how deep dives moved it since the first look', () => {
    const m = fitMove({ fitScore: 7.8, chapters: [ch(1, '2026-12-02'), ch(2, '2026-12-08', 0.2), ch(3, '2026-12-16', 0.4)] }, now)!;
    expect([m.start, m.now, m.dives]).toEqual([7.2, 7.8, 2]);
    expect(m.line).toBe('Started at 7.2 on Dec 2. After 2 deep dives it’s 7.8.');
  });
  it('keeps the year for an older first look and says when nothing changed', () => {
    const m = fitMove({ fitScore: 6, chapters: [ch(1, '2025-11-13'), ch(2, '2026-01-02', 0)] }, now)!;
    expect(m.line).toBe('Started at 6.0 on Nov 13, 2025. After 1 deep dive it’s the same.');
  });
  it('is null without deep dives', () => {
    expect(fitMove({ fitScore: 6, chapters: [ch(1, '2026-12-02')] }, now)).toBeNull();
  });
});

describe('fitAsOf', () => {
  const now = new Date('2026-12-18T10:00:00');
  it('dates the score from the first research when there are no dives', () => {
    expect(fitAsOf({ createdAt: '2026-12-17', chapters: [ch(1, '2026-12-17')] }, now)).toEqual({ line: 'Score from Claude’s research on Dec 17, 2026 · yesterday', stale: false });
  });
  it('uses the latest deep dive when there is one', () => {
    const a = fitAsOf({ createdAt: '2026-12-02', chapters: [ch(1, '2026-12-02'), ch(3, '2026-12-15'), ch(2, '2026-12-08')] }, now);
    expect(a.line).toBe('Last updated by a deep dive on Dec 15, 2026 · 3 days ago');
  });
  it('flags a score nobody has looked at for months', () => {
    expect(fitAsOf({ createdAt: '2026-06-01', chapters: [] }, now).stale).toBe(true);
  });
});

describe('labels', () => {
  it('names the ring button as one sentence', () => {
    expect(fitLabel(7.84)).toBe('100× fit: 7.8 out of 10, a good fit. What does it mean?');
  });
  it('clamps the scale position', () => {
    expect([fitPct(-2), fitPct(7.8), fitPct(12)]).toEqual([0, 78, 100]);
  });
});

describe('fitDiff', () => {
  const A = {
    ticker: 'TIDE', fitScore: 8.2,
    checklist: [check('smallCap', 'pass'), check('runway', 'pass'), check('highRoic', 'pass'), check('moat', 'unclear')],
    sections: [section('growth', 'good'), section('profitability', 'good'), section('safety', 'ok'), section('price', 'bad')],
  };
  const B = {
    ticker: 'CER', fitScore: 5.6,
    checklist: [check('smallCap', 'pass'), check('runway', 'fail'), check('highRoic', 'unclear'), check('moat', 'pass')],
    sections: [section('growth', 'bad'), section('profitability', 'good'), section('safety', 'bad'), section('price', 'ok')],
  };
  const d = fitDiff(A, B);

  it('names the higher score and the gap at one decimal', () => {
    expect(d.leader).toBe('a');
    expect(d.gap).toBe(2.6);
    expect(d.headline).toBe('TIDE scores 2.6 higher.');
  });
  it('lists only lines that differ, widest first, then the leader’s', () => {
    expect(d.rows.map((r) => `${r.key}:${r.favours}${r.wide ? '!' : ''}`)).toEqual(['runway:a!', 'highRoic:a', 'safety:a', 'moat:b', 'price:b']);
    expect(d.rows.some((r) => r.key === 'smallCap' || r.key === 'profitability')).toBe(false);
  });
  it('drops a section its checklist twin already says for the same side', () => {
    // growth (good vs bad) says what runway (pass vs fail) says → once.
    expect(d.rows.some((r) => r.key === 'growth')).toBe(false);
    // price (bad vs ok) favours CER while valuation isn't in either checklist → kept.
    expect(d.rows.find((r) => r.key === 'price')?.b.status).toBe('So-so');
  });
  it('says honestly when the lines lean the other way', () => {
    const flip = fitDiff({ ...A, fitScore: 5 }, B);
    expect(flip.leader).toBe('b');
    expect(flip.line).toBe('3 lines read better for TIDE and 2 for CER — Claude weighs some lines more than others.');
    expect(d.line).toBe('3 lines read better for TIDE, 2 for CER.');
  });
  it('handles equal scores and identical research', () => {
    const same = fitDiff(A, { ...A, ticker: 'TWIN', fitScore: 8.24 });
    expect(same.leader).toBeNull();
    expect(same.headline).toBe('Both score 8.2.');
    expect(same.rows).toEqual([]);
    expect(same.line).toMatch(/read the same/);
  });
  it('never reads as advice', () => {
    for (const x of [d, fitDiff({ ...A, fitScore: 5 }, B), fitDiff(A, { ...A, fitScore: 8.2 })]) {
      expect(`${x.headline} ${x.line}`).not.toMatch(/\b(buy|sell|better investment|will rise|guarantee)\b/i);
    }
  });
});

describe('fitAverage', () => {
  it('averages the holdings that have a score', () => {
    const a = fitAverage([8.2, 6.4, null, 7.1]);
    expect(a?.avg).toBe(7.2);
    expect(a?.band.label).toBe('A good fit');
    expect(a?.count).toBe(3);
    expect(a?.line).toBe('2 of your 3 are a good fit or better.');
  });
  it('one stock and none', () => {
    expect(fitAverage([6])?.line).toBe('Your one stock is below a good fit.');
    expect(fitAverage([null])).toBeNull();
    expect(fitAverage([])).toBeNull();
  });
});

describe('fitBandCounts', () => {
  it('counts companies per band, highest band first, at one decimal', () => {
    expect(fitBandCounts([8.4, 7.96, 7.1, 5.6, 4.2, 6.95]).map((x) => `${x.band.short}:${x.n}`))
      .toEqual(['Rare fit:2', 'Good fit:2', 'Partial fit:1', 'Weak fit:1']);
  });
});

describe('fitChanges', () => {
  const report = {
    checklist: [check('runway', 'unclear', 'Long runway to grow'), check('valuation', 'unclear', 'Reasonable price'), check('moat', 'unclear', 'Hard to copy'), check('smallCap', 'pass'), check('coffeeCan', 'unclear', 'Hold 10 years')],
    mustGoRight: ['Keep growing 25%+', '  ', 'Founders stay in charge'],
    killSwitches: ['Founders sell large stakes', 'Growth drops below 15%'],
  };
  const c = fitChanges(report);

  it('up: lines still to prove (not the price line, at most 2), then the research’s must-go-right list', () => {
    expect(c.up.map((x) => x.key)).toEqual(['check-runway', 'check-moat', 'must-0', 'must-2']);
    expect(c.up[0]).toMatchObject({ text: 'Claude finds proof for “Long runway to grow”', tab: 'story', focus: 'check-runway', from: 'Not proven yet. The checklist says: “runway note”' });
    expect(c.up[2]).toMatchObject({ text: 'Keep growing 25%+', tab: 'risks', focus: 'must-0' });
  });
  it('down: the sell signals in the research’s own words, each pointing at its line', () => {
    expect(c.down.map((x) => [x.text, x.focus])).toEqual([['Founders sell large stakes', 'kill-0'], ['Growth drops below 15%', 'kill-1']]);
  });
  it('says where each side comes from once, under its heading', () => {
    expect(c.up[2]!.from).toBeUndefined();
    expect(changeSource(c.up, 'up')).toBe('From the checklist and the research’s “What must go right”');
    expect(changeSource(c.up.slice(2), 'up')).toBe('From the research’s “What must go right”');
    expect(changeSource(c.up.slice(0, 2), 'up')).toBe('From the checklist');
    expect(changeSource(c.down, 'down')).toBe('From the research’s sell signals');
  });
  it('invents nothing when the research has no lists', () => {
    expect(fitChanges({ checklist: [check('smallCap', 'pass')], mustGoRight: [], killSwitches: [] })).toEqual({ up: [], down: [] });
  });
  it('never reads as advice or a forecast', () => {
    for (const x of [...c.up, ...c.down]) expect(`${x.text} ${x.from ?? ''}`).not.toMatch(/\b(buy|will rise|price target|guarantee)\b/i);
  });
});
