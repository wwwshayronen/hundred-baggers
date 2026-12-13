import { describe, expect, it } from 'vitest';
import { demoHistory } from '../api/demoData.ts';
import { cleanQuery, findResearched, queryIssue, tipNotes, tipSummary } from './tipCheck.ts';

describe('tipCheck', () => {
  it('puts warnings first, then things to keep in mind, then good signs', () => {
    const notes = tipNotes('news', ['growing', 'urgent', 'cheap']);
    expect(notes.map((n) => n.id)).toEqual(['urgent', 'news', 'cheap', 'growing']);
    expect(notes.map((n) => n.tone)).toEqual(['bad', 'ok', 'ok', 'good']);
  });

  it('flags paid promotion and social hype as warnings', () => {
    expect(tipNotes('paid', [])[0]).toMatchObject({ id: 'paid', tone: 'bad' });
    expect(tipNotes('social', [])[0]).toMatchObject({ id: 'social', tone: 'bad' });
    expect(tipNotes('self', [])).toEqual([]);
  });

  it('keeps one note when a friend tipped you and you trust them', () => {
    const ids = tipNotes('friend', ['trusted']).map((n) => n.id);
    expect(ids).toEqual(['trusted']);
    expect(tipNotes('friend', []).map((n) => n.id)).toEqual(['friend']);
  });

  it('sums the check up about the tip, never about buying', () => {
    expect(tipSummary(tipNotes('paid', ['urgent'])).title).toBe('2 warning signs — slow down');
    expect(tipSummary(tipNotes('social', [])).title).toBe('One warning sign — slow down');
    expect(tipSummary(tipNotes('news', [])).tone).toBe('ok');
    expect(tipSummary(tipNotes('self', ['growing']))).toMatchObject({ tone: 'good', title: 'No warning signs in this tip' });
    for (const s of [tipSummary([]), tipSummary(tipNotes('paid', ['urgent', 'price-up']))]) {
      expect(`${s.title} ${s.body}`).not.toMatch(/\b(buy it|sell it|you should)\b/i);
    }
  });

  it('tidies what you typed and catches empty or number-only input', () => {
    expect(cleanQuery('  $nwnd  ')).toBe('nwnd');
    expect(cleanQuery('Northwind   Labs')).toBe('Northwind Labs');
    expect(cleanQuery('x'.repeat(60))).toHaveLength(40);
    expect(queryIssue('   ')).toBe('empty');
    expect(queryIssue('$')).toBe('empty');
    expect(queryIssue('1234')).toBe('unreadable');
    expect(queryIssue('tsla')).toBeNull();
  });

  it('finds companies Claude already researched by ticker or name', () => {
    expect(findResearched('$nwnd', demoHistory).map((r) => r.ticker)).toEqual(['NWND']);
    expect(findResearched('tidewater', demoHistory).map((r) => r.ticker)).toEqual(['TIDE']);
    expect(findResearched('Grid', demoHistory).map((r) => r.ticker)).toEqual(['ALPN']);
    // Too short to match names, and no ticker is "ki"
    expect(findResearched('ki', demoHistory)).toEqual([]);
    expect(findResearched('apple', demoHistory)).toEqual([]);
    expect(findResearched('', demoHistory)).toEqual([]);
  });
});
