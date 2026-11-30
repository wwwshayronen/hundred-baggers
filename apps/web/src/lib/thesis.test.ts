import { describe, expect, it } from 'vitest';
import { demoReport, demoTide } from '../api/demoData.ts';
import { appendIdea, heldFor, shortIdea, thesisIdeas } from './thesis.ts';

describe('thesis', () => {
  it('shortens long sentences on a word boundary', () => {
    expect(shortIdea('Founders own 22%.')).toBe('Founders own 22%');
    const s = shortIdea('High switching costs, but a big vendor could target small fleets and undercut on price', 40);
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith('…')).toBe(true);
    expect(s).not.toMatch(/[ ,]…$/);
  });

  it('suggests facts that passed plus what must go right', () => {
    const ideas = thesisIdeas(demoReport);
    expect(ideas).toHaveLength(4);
    expect(ideas).toContain('Worth $640M today');
    expect(ideas.at(-1)).toMatch(/^Betting on: keep growing/);
    // Unclear / failed checks are never offered as reasons to buy.
    expect(ideas.join(' ')).not.toMatch(/fair, not a bargain/);
    expect(thesisIdeas(demoTide).join(' ')).not.toMatch(/Founder retired/);
  });

  it('copes with thin research', () => {
    expect(thesisIdeas({ checklist: [], mustGoRight: [] })).toEqual([]);
    expect(thesisIdeas({ checklist: [], mustGoRight: ['Win Europe'] })).toEqual(['Betting on: win Europe']);
  });

  it('appends ideas as sentences without duplicates', () => {
    expect(appendIdea('', 'Founders own 22%')).toBe('Founders own 22%.');
    expect(appendIdea('Cheap', 'Founders own 22%')).toBe('Cheap. Founders own 22%.');
    expect(appendIdea('Cheap!', 'No debt')).toBe('Cheap! No debt.');
    expect(appendIdea('founders own 22%.', 'Founders own 22%')).toBe('founders own 22%.');
  });

  it('says how long you have held it', () => {
    const now = Date.parse('2026-11-30T12:00:00Z');
    const ago = (d: number) => new Date(now - d * 864e5).toISOString();
    expect(heldFor(ago(0), now)).toBe('today');
    expect(heldFor(ago(1), now)).toBe('1 day');
    expect(heldFor(ago(45), now)).toBe('1 month');
    expect(heldFor(ago(180), now)).toBe('5 months');
    expect(heldFor(ago(430), now)).toBe('1 year 2 months');
    expect(heldFor(ago(731), now)).toBe('2 years');
  });
});
