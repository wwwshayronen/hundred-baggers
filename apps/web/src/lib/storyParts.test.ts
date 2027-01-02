import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { demoReport, demoTide } from '../api/demoData.ts';
import { readMinutes, splitSentences, storyParts, wordCount } from './storyParts.ts';

const drops = new URL('../../../../research/', import.meta.url);
const stories: [string, string][] = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: { ticker: string; story: string } }[]).map(({ pick }): [string, string] => [pick.ticker, pick.story]));

describe('storyParts', () => {
  it('keeps every sentence of every real story, in order', () => {
    expect(stories.length).toBeGreaterThan(20);
    const letters = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
    for (const [ticker, story] of stories) {
      const parts = storyParts(story);
      // A future story may not follow the order; then it is shown as written.
      if (!parts) continue;
      const paras = story.split(/\n\s*\n/);
      parts.forEach((p, i) => {
        const shown = letters([p.lead, ...p.rest].join(' '));
        const heading = p.title.replace(/\?$/, '');
        const whole = letters(paras[i]!);
        const own = whole.startsWith(letters(heading)) ? whole.slice(letters(heading).length).replace(/^[:?]\s+/, '') : whole;
        expect([whole, own], `${ticker} part ${i + 1}`).toContain(shown);
      });
    }
  });

  it('gives the research so far its headings, ending on the worry', () => {
    const known = stories.filter(([t]) => ['KEYS', 'IXX', 'CRAWA', 'TRAK', 'IRMD'].includes(t));
    expect(known).toHaveLength(5);
    for (const [ticker, story] of known) {
      const titles = storyParts(story)!.map((p) => p.title);
      expect(titles[0], ticker).toBe('The company');
      expect(titles.at(-1), ticker).toMatch(/^The biggest worr/);
      expect(new Set(titles).size, ticker).toBe(5);
    }
  });

  it('uses the paragraph’s own opening as its heading, without repeating it', () => {
    const [, pay] = storyParts(demoReport.story)!;
    expect(pay!.title).toBe('Why customers pay');
    expect(pay!.lead).toMatch(/^A better route saves fuel/);
  });

  it('a very short first sentence, or a question, brings the next one along', () => {
    const filler = 'It sells many plain things to many plain people in many plain towns. '.repeat(6);
    const parts = storyParts(`${filler}\n\nWhy customers pay: Is it cheap enough for a small family shop to try? Yes, it is. ${filler}\n\nThe biggest worry: growth is slow. Sales rose only five percent. ${filler}`)!;
    expect(parts[1]!.lead).toMatch(/Yes, it is\./);
    expect(parts[2]!.lead).toBe('Growth is slow. Sales rose only five percent. It sells many plain things to many plain people in many plain towns.');
  });

  it('never hides, or sets apart, just a few words', () => {
    for (const [ticker, story] of stories) for (const p of storyParts(story) ?? []) for (const t of p.rest) {
      expect(wordCount(t), `${ticker}: ${t}`).toBeGreaterThanOrEqual(12);
    }
  });

  it('leaves a short story, or one in another order, as it was written', () => {
    expect(storyParts(demoTide.story)).toBeNull();
    const odd = 'Some words that say nothing about their place in the story at all. '.repeat(8);
    expect(storyParts([odd, odd, odd, odd].join('\n\n'))).toBeNull();
  });
});

describe('splitSentences', () => {
  it('doesn’t break at abbreviations or decimals', () => {
    expect(splitSentences('Dr. Gottfried runs it. The U.S. Forest Service pays $3.5M a year. £2 is cheap.'))
      .toEqual(['Dr. Gottfried runs it.', 'The U.S. Forest Service pays $3.5M a year.', '£2 is cheap.']);
  });
});

it('reading time is never zero', () => {
  expect(readMinutes('Short.')).toBe(1);
  expect(wordCount(' two  words ')).toBe(2);
});
