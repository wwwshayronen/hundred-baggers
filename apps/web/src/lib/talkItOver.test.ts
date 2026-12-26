import { describe, expect, it } from 'vitest';
import type { Report } from '@hb/shared';
import { balancedPoints, buildTake, TAKE_FOOTER, TAKE_NOTE_MAX } from './talkItOver.ts';

const base = {
  id: 'r1', createdAt: '2026-12-01T06:00:00Z', ticker: 'TIDE', name: 'Tidewater Ports', exchange: 'NASDAQ', sector: 'Logistics',
  whatTheyDo: 'Runs software that schedules ships in ports', oneLiner: 'A **small** software firm most ports already use.',
  story: '', fitScore: 7.84, checklist: [], sections: [],
  twinEngines: { earningsGrowthPct: null, multipleNow: null, multipleFair: null, explain: '' }, priceHistory: [],
  bull: ['Sales up 30% a year', 'Founder owns 20%', 'No debt', 'Big ports signing up'],
  bear: ['Only 3 big customers', 'Shares are pricey'],
  mustGoRight: ['Keeps winning ports'], killSwitches: ['Loses a top-3 customer'], sources: [],
  chapters: [{ day: 1, date: '2026-12-01', title: 'First look', body: '', findings: [], scoreChange: 0 }],
  status: 'new',
} as unknown as Report;
const r = (extra: Partial<Report> = {}): Report => ({ ...base, ...extra });

describe('balancedPoints', () => {
  it('never lists more reasons to win than risks', () => {
    const p = balancedPoints(base);
    expect(p.reasons).toEqual(['Sales up 30% a year', 'Founder owns 20%']);
    expect(p.risks).toHaveLength(2);
  });
  it('caps at three of each', () => {
    const p = balancedPoints(r({ bear: ['a', 'b', 'c', 'd'] }));
    expect(p.reasons).toHaveLength(3);
    expect(p.risks).toEqual(['a', 'b', 'c']);
  });
  it('falls back to sell signals, then must-go-rights, when no risks are listed', () => {
    expect(balancedPoints(r({ bear: [] })).risks).toEqual(['Loses a top-3 customer']);
    expect(balancedPoints(r({ bear: [], killSwitches: [] })).risks).toEqual(['It needs this to go right: Keeps winning ports']);
  });
  it('shows no upside when there is no downside at all', () => {
    expect(balancedPoints(r({ bear: [], killSwitches: [], mustGoRight: [] }))).toEqual({ reasons: [], risks: [] });
  });
});

describe('buildTake', () => {
  it('writes a balanced plain-text take with fit, rethink, date and the not-advice line', () => {
    const t = buildTake(base);
    expect(t.text).toContain('Tidewater Ports (TIDE) · NASDAQ');
    expect(t.text).toContain('A small software firm'); // markdown stripped
    expect(t.text).toContain('100× fit: 7.8/10 — a good fit');
    expect(t.text).toContain('Why it could win:\n• Sales up 30% a year\n• Founder owns 20%');
    expect(t.text).toContain('Why it could go wrong:\n• Only 3 big customers\n• Shares are pricey');
    expect(t.text).toContain('Claude would rethink it if: Loses a top-3 customer');
    expect(t.text).toContain('Researched by Claude on Dec 1, 2026.');
    expect(t.text.endsWith(TAKE_FOOTER)).toBe(true);
    expect(t.note).toBeNull();
    expect(t.question).toBeNull();
  });
  it('puts the sender’s own line first, quoted and trimmed, and the question near the end', () => {
    const t = buildTake(base, { note: '  I like that   the founder owns a lot ', question: 'worry' });
    expect(t.text.startsWith('“I like that the founder owns a lot”\n')).toBe(true);
    expect(t.text).toContain('What would worry you about this one?\n\nResearched by');
  });
  it('caps a long note and drops an empty one', () => {
    expect(buildTake(base, { note: 'x'.repeat(400) }).note).toHaveLength(TAKE_NOTE_MAX);
    expect(buildTake(base, { note: '   ' }).note).toBeNull();
  });
  it('names the latest deep dive date', () => {
    const t = buildTake(r({ chapters: [...base.chapters, { day: 2, date: '2026-12-20', title: 'Dive', body: '', findings: [], scoreChange: 0.2 }] }));
    expect(t.asOf).toBe('Researched by Claude on Dec 1, 2026 · latest deep dive Dec 20, 2026');
  });
  it('does not repeat a sell signal that already stood in as a risk', () => {
    const t = buildTake(r({ bear: [] }));
    expect(t.risks).toEqual(['Loses a top-3 customer']);
    expect(t.rethink).toBeNull();
  });
  it('says so when the research lists only one side', () => {
    const t = buildTake(r({ bear: [], killSwitches: [], mustGoRight: [] }));
    expect(t.text).toContain('doesn’t list both sides yet');
    expect(t.text).not.toContain('Why it could win');
  });
});
