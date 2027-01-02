import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { Chapter, Report, Section } from '@hb/shared';
import { demoKoraDive, demoReport } from '../api/demoData.ts';
import { localMoney } from './localMoney.ts';
import { accentOf, captionWords, estimateChar, lowerFirst, namesIn, wordAt, countWords, diveBlurb, englishVoices, pickVoice, placeAt, voiceName, diveScript, listenBlurb, listenScript, minutesLeft, nextRate, parseSpots, partLabel, resumeAt, resumeLine, sentences, SPOT_MAX_AGE_MS, speakable, spokenDate, withSpot } from './listen.ts';

const drops = new URL('../../../../research/', import.meta.url);
const real = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: Report }[]).map((p) => p.pick));

const section = (title: string, grade: Section['grade'], verdict: string): Section => ({ id: 'growth', title, verdict, grade, metrics: [] });
const ch = (day: number, date: string, extra: Partial<Chapter> = {}): Chapter => ({ day, date, title: `Day ${day}`, body: '', findings: [], scoreChange: 0, ...extra });

const report = {
  name: 'Victorian Plumbing Group',
  exchange: 'LSE AIM',
  sector: 'Online retail',
  whatTheyDo: 'Sells baths, showers and tiles online',
  oneLiner: 'A founder-owned, debt-free UK online bathroom shop.',
  story: 'It sold £344M of goods, up 11%.\n\nIt earns ~20% on its money and trades at 12× spare cash.',
  fitScore: 5.1,
  sections: [section('Is it growing?', 'ok', 'Record sales, up 11%.'), section('Can it survive bad times?', 'good', '£25.4M of net cash.')],
  bull: ['Leader with 73% awareness.', 'Debt-free'],
  bear: ['Big, put-off-able purchases.'],
  mustGoRight: ['Margins rise from 6% toward 8–10%.'],
  killSwitches: ['Order growth turns negative.'],
  chapters: [ch(1, '2026-12-21')],
};

describe('money that isn’t dollars', () => {
  it('says other currencies by name, whichever side the sign is on', () => {
    expect(speakable('sales went from C$121M to about C$233M')).toBe('sales went from 121 million Canadian dollars to about 233 million Canadian dollars');
    expect(speakable('C$20–30M of cash')).toBe('20 to 30 million Canadian dollars of cash');
    expect(speakable('US$21.4M')).toBe('21.4 million US dollars');
    expect(speakable('about NOK 796 million, or 5M NOK')).toBe('about 796 million Norwegian kroner, or 5 million Norwegian kroner');
    expect(speakable('about 1.09B zł, 35 zł of every 100 zł; sales in złoty')).toBe('about 1.09 billion zloty, 35 zloty of every 100 zloty; sales in zloty');
    expect(speakable('₪12M')).toBe('12 million shekels');
  });

  it('says once whose money it is, before the first amount, on the real research', () => {
    const foreign = real.filter((r) => localMoney(r));
    expect(foreign.length).toBeGreaterThanOrEqual(14);
    for (const r of foreign) {
      const all = listenScript(r).parts.flatMap((p) => p.sentences);
      const note = all.findIndex((s) => s.startsWith(`${r.name} reports in `));
      const first = all.findIndex((s, i) => i !== note && /(?:pounds|euros|zloty|Canadian dollars|Norwegian kroner|pence)\b/.test(s) && /\d/.test(s));
      expect(note, r.ticker).toBeGreaterThan(0);
      expect(note, `${r.ticker}: ${all[first]}`).toBeLessThan(first);
      expect(all.filter((s) => s.includes(' reports in ')).length, r.ticker).toBe(1);
      expect(all.filter((s) => /[$£€₪]|\bzł|\bC\d|\bNOK\b/.test(s)), r.ticker).toEqual([]);
      for (const p of listenScript(r).parts) expect(p.places).toHaveLength(p.sentences.length);
    }
    for (const r of real.filter((x) => !localMoney(x))) expect(listenScript(r).parts.flatMap((p) => p.sentences).join(' ')).not.toMatch(/reports in (?:British|Polish|Canadian|Norw|euros)/);
  });

  it('reads the yardstick out, and a dive gets it too', () => {
    const kora = demoKoraDive();
    const dive = diveScript(kora, kora.chapters[1]!);
    expect(dive.parts[0]!.sentences.slice(2, 4)).toEqual(['Kora Biofoods reports in British pounds.', '10 million pounds is about 13 million US dollars.']);
    expect(diveScript(demoReport, demoReport.chapters.at(-1)!).parts.flatMap((p) => p.sentences).join(' ')).not.toMatch(/reports in/);
  });
});

describe('speakable', () => {
  it('says money as words, with the scale before the currency', () => {
    expect(speakable('It sold £344M of goods')).toBe('It sold 344 million pounds of goods');
    expect(speakable('a £1.5bn market')).toBe('a 1.5 billion pounds market');
    expect(speakable('about $356M at 84p a share')).toBe('about 356 million dollars at 84 pence a share');
    expect(speakable('€12 billion')).toBe('12 billion euros');
    expect(speakable('£25.4 of cash')).toBe('25.4 pounds of cash');
  });
  it('says percentages, multiples, ranges, about and up/down', () => {
    expect(speakable('toward 8–10%')).toBe('toward 8 to 10 percent');
    expect(speakable('trades at 12× spare cash, or 18x profit')).toBe('trades at 12 times spare cash, or 18 times profit');
    expect(speakable('~$356M')).toBe('about 356 million dollars');
    expect(speakable('orders (+16%) but the average order (-6%)')).toBe('orders (up 16 percent) but the average order (down 6 percent)');
    expect(speakable('1.2M orders')).toBe('1.2 million orders');
  });
  it('spells out finance shorthand and drops formatting marks', () => {
    expect(speakable('ROIC of 21% in FY2026 vs. 15% in H1')).toBe('return on capital of 21 percent in financial year 2026 versus 15 percent in the first half');
    expect(speakable('**Strong** [IR page](https://x.com) & more')).toBe('Strong IR page and more');
    expect(speakable('Tiles, e.g. porcelain')).toBe('Tiles, for example porcelain');
  });
  it('leaves words with an x or an M alone', () => {
    expect(speakable('Max sells boxes to MFI')).toBe('Max sells boxes to MFI');
    expect(speakable('£20 more')).toBe('20 pounds more');
  });
  it('says the money word once for a range of amounts', () => {
    expect(speakable('forecasts of £22–24M.')).toBe('forecasts of 22 to 24 million pounds.');
    expect(speakable('guides to $114-117 million for 2026')).toBe('guides to 114 to 117 million dollars for 2026');
    expect(speakable('about £16–£17 of every £100 of sales')).toBe('about 16 to 17 pounds of every 100 pounds of sales');
    expect(speakable('from $5.8M to $17.6M')).toBe('from 5.8 million dollars to 17.6 million dollars');
  });
  it('reads "+" after a number and slashes as words', () => {
    expect(speakable('a network of 130+ dealers')).toBe('a network of 130 or more dealers');
    expect(speakable('the filter wants 10%+).')).toBe('the filter wants 10 percent or more).');
    expect(speakable('at £150M+ a month')).toBe('at 150 million pounds or more a month');
    expect(speakable('OTCQX/OTCQB companies')).toBe('OTCQX and OTCQB companies');
    expect(speakable('industrial products / acquirer')).toBe('industrial products, acquirer');
    expect(speakable('$5/share and/or more')).toBe('5 dollars per share or more');
    expect(speakable('a P/E of 12')).toBe('a price to earnings of 12');
  });
});

describe('lowerFirst', () => {
  const names = namesIn(['A new plant in Houston opens soon.', 'Shops such as Boots, Walmart and CVS stock it.']);
  it('lowercases plain words after "First, " but keeps names the research writes with a capital', () => {
    expect(lowerFirst('The BKR 9500 slips', names)).toBe('the BKR 9500 slips');
    expect(lowerFirst('Backlog keeps falling', names)).toBe('backlog keeps falling');
    expect(lowerFirst('Houston slips past mid-2027', names)).toBe('Houston slips past mid-2027');
    expect(lowerFirst('Walmart cuts shelf space', names)).toBe('Walmart cuts shelf space');
    expect(lowerFirst('CVS stops stocking it', names)).toBe('CVS stops stocking it');
  });
  it('does not take a sentence start for a name', () => {
    expect(namesIn(['Sales rose. Margins fell, and Leeds grew.']).has('Margins')).toBe(false);
    expect(namesIn(['Sales rose. Margins fell, and Leeds grew.']).has('Leeds')).toBe(true);
  });
});

describe('read-along caption', () => {
  const s = 'It sold 344 million pounds of goods.';
  const words = captionWords(s);
  it('splits into words that join back into the sentence', () => {
    expect(words.map((w) => w.text).join('')).toBe(s);
    expect(words[2]).toEqual({ text: '344 ', start: 8 });
  });
  it('finds the word being read from a character position', () => {
    expect(wordAt(words, 0)).toBe(0);
    expect(wordAt(words, 8)).toBe(2);
    expect(wordAt(words, 10)).toBe(2);
    expect(wordAt(words, 999)).toBe(words.length - 1);
    expect(wordAt([], 5)).toBe(0);
  });
  it('estimates by time when the phone gives no word events, never past the last word', () => {
    expect(estimateChar(s, 0)).toBe(0);
    const mid = estimateChar(s, 1000);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(s.length);
    expect(estimateChar(s, 1000, 1.25)).toBeGreaterThan(mid);
    expect(estimateChar(s, 60_000)).toBe(s.indexOf('goods.'));
  });
});

describe('sentences', () => {
  it('splits paragraphs and sentences without breaking decimals', () => {
    expect(sentences('It grew 1.5 times. Then it slowed!\n\nNew para here.')).toEqual(['It grew 1.5 times.', 'Then it slowed!', 'New para here.']);
  });
  it('breaks very long sentences at commas so no utterance runs too long', () => {
    const long = Array.from({ length: 30 }, (_, i) => `item number ${i}`).join(', ') + '.';
    const out = sentences(long);
    expect(out.length).toBeGreaterThan(1);
    for (const s of out) expect(s.length).toBeLessThanOrEqual(240);
    expect(out.join(' ')).toBe(speakable(long));
  });
});

describe('listenScript', () => {
  it('reads the report in the order a beginner needs it, ending on not-advice', () => {
    const s = listenScript(report, new Date('2026-12-21'));
    expect(s.parts.map((p) => p.id)).toEqual(['intro', 'story', 'fit', 'bull', 'bear', 'end']);
    expect(s.parts[0]!.sentences[0]).toBe('Victorian Plumbing Group.');
    expect(s.parts[1]!.sentences).toEqual(['It sold 344 million pounds of goods, up 11 percent.', 'It earns about 20 percent on its money and trades at 12 times spare cash.']);
    expect(s.parts[2]!.sentences[0]).toBe('Claude gives it 5.1 out of 10 for how well it fits the 100-bagger profile: a partial fit.');
    expect(s.parts[2]!.sentences).toContain('Here’s how it did on the two big questions.');
    expect(s.parts[2]!.sentences).toContain('Can it survive bad times?');
    expect(s.parts[2]!.sentences).toContain('Strong.');
    expect(s.parts[3]!.sentences).toEqual(['Two reasons it could work.', 'First, leader with 73 percent awareness.', 'Second, debt-free.']);
    expect(s.parts[4]!.sentences).toEqual([
      'One thing that could go wrong.', 'Big, put-off-able purchases.',
      'For this to work, these must go right.', 'Margins rise from 6 percent toward 8 to 10 percent.',
      'And Claude would rethink it if any of these happen.', 'Order growth turns negative.',
    ]);
    expect(s.parts.at(-1)!.sentences.join(' ')).toMatch(/not financial advice/);
    expect(s.minutes).toBe(Math.ceil(s.words / 160));
  });
  it('adds the latest deep dive with its answer and findings', () => {
    const s = listenScript({ ...report, chapters: [ch(1, '2026-12-01'), ch(2, '2026-12-10', { title: 'Old' }), ch(3, '2026-12-18', { title: 'Is the moat real?', answer: 'Probably yes.', findings: ['No rival covers 15 ports.'] })] }, new Date('2026-12-21'));
    const dive = s.parts.find((p) => p.id === 'dive')!;
    expect(dive.sentences).toEqual(['The latest deep dive, from December 18: Is the moat real?', 'Probably yes.', 'What it found.', 'No rival covers 15 ports.']);
  });
  it('skips empty parts instead of announcing nothing', () => {
    const s = listenScript({ ...report, bull: [], bear: [], mustGoRight: [], killSwitches: [], whatTheyDo: undefined });
    expect(s.parts.map((p) => p.id)).toEqual(['intro', 'story', 'fit', 'end']);
    expect(s.parts[0]!.sentences.join(' ')).not.toMatch(/What they do/);
  });
  it('never says buy or sell', () => {
    const text = listenScript(report).parts.flatMap((p) => p.sentences).join(' ');
    expect(text).not.toMatch(/\b(buy it|sell it|you should|guarantee)\b/i);
  });
});

describe('player helpers', () => {
  const s = listenScript(report, new Date('2026-12-21'));
  it('labels the part and the blurb', () => {
    expect(partLabel(s, 1)).toBe('2 of 6 · The story');
    expect(partLabel(s, 9)).toBe('');
    expect(listenBlurb(s)).toBe(`About ${s.minutes} min · the story, the fit, the risks`);
  });
  it('counts minutes left, faster at a higher speed, zero at the end', () => {
    const long = listenScript({ ...report, story: Array.from({ length: 80 }, () => 'This is a sentence with eight words in it.').join(' ') });
    expect(minutesLeft(long, 0, 0)).toBe(long.minutes);
    expect(minutesLeft(long, 0, 0, 1.25)).toBeLessThan(long.minutes);
    expect(minutesLeft(long, long.parts.length, 0)).toBe(0);
  });
  it('cycles speed and says counts and dates', () => {
    expect(nextRate(0.85)).toBe(1);
    expect(nextRate(1)).toBe(1.25);
    expect(nextRate(1.25)).toBe(0.85);
    expect(countWords(3, 'reason')).toBe('three reasons');
    expect(countWords(1, 'thing')).toBe('one thing');
    expect(spokenDate('2025-03-04', new Date('2026-12-21'))).toBe('March 4, 2025');
  });
});

describe('diveScript', () => {
  const dive = ch(3, '2026-12-19', {
    title: 'Can margins really reach 8%?',
    answer: 'Probably, but not this year.',
    body: 'Claude read the last two results.\n\nCosts fell by £4M.',
    findings: ['Freight costs are down 20%', 'Marketing is flat'],
    scoreChange: 0.6,
  });
  const now = new Date('2026-12-21T09:00:00Z');
  it('reads the question, the answer, what was looked at, the findings and how it moved the score', () => {
    const s = diveScript({ name: 'Victorian Plumbing Group', ticker: 'VIC', sections: [] }, dive, now);
    expect(s.parts.map((p) => p.id)).toEqual(['question', 'looked', 'found', 'end']);
    expect(s.parts[0]!.sentences).toEqual([
      'A deep dive on Victorian Plumbing Group, day 3, from December 19.',
      'Can margins really reach 8 percent?',
      'The short answer: Probably, but not this year.',
    ]);
    expect(s.parts[1]!.sentences).toContain('Costs fell by 4 million pounds.');
    expect(s.parts[2]!.sentences).toEqual(['First, freight costs are down 20 percent.', 'Second, marketing is flat.']);
    expect(s.parts[3]!.sentences[0]).toBe('This dive moved the 100-bagger fit score up by 0.6.');
    expect(s.parts[3]!.sentences.join(' ')).toMatch(/not financial advice/);
    expect(diveBlurb(s, dive)).toBe('About 1 min · answer and findings');
  });
  it('skips what a dive does not have and says when the score did not move', () => {
    const s = diveScript({ name: 'X', ticker: 'X', sections: [] }, ch(2, '2026-12-20', { body: 'Short.', scoreChange: 0 }), now);
    expect(s.parts.map((p) => p.id)).toEqual(['question', 'looked', 'end']);
    expect(s.parts[2]!.sentences[0]).toBe('This dive left the 100-bagger fit score where it was.');
    expect(diveBlurb(s, { answer: undefined })).toBe('About 1 min · what Claude looked at');
  });
});

describe('where you stopped', () => {
  const s = listenScript(report, new Date('2026-12-21T09:00:00Z'));
  const now = Date.UTC(2026, 11, 21);
  const idx = (id: string) => s.parts.findIndex((p) => p.id === id);
  it('carries on from the saved part and sentence, by part id', () => {
    expect(resumeAt(s, { part: 'bear', sentence: 2, at: now - 1000 }, now)).toEqual({ part: idx('bear'), sentence: 2 });
    expect(resumeLine(s, { part: idx('bear'), sentence: 0 })).toMatch(/^From What could go wrong · about \d+ min left$/);
  });
  it('has nothing to carry on when barely started, at the end, unknown, or a month old', () => {
    expect(resumeAt(s, undefined, now)).toBeNull();
    expect(resumeAt(s, { part: 'intro', sentence: 1, at: now }, now)).toBeNull();
    expect(resumeAt(s, { part: 'end', sentence: 0, at: now }, now)).toBeNull();
    expect(resumeAt(s, { part: 'dive', sentence: 0, at: now }, now)).toBeNull(); // this report has no deep dive
    expect(resumeAt(s, { part: 'bear', sentence: 0, at: now - SPOT_MAX_AGE_MS - 1 }, now)).toBeNull();
  });
  it('moves past a part that has since got shorter', () => {
    expect(resumeAt(s, { part: 'bull', sentence: 99, at: now }, now)).toEqual({ part: idx('bear'), sentence: 0 });
  });
  it('saves, forgets and keeps only the newest spots; drops anything malformed from storage', () => {
    let spots = withSpot({}, 'a', { part: 'story', sentence: 1, at: 1 });
    spots = withSpot(spots, 'b', { part: 'bear', sentence: 0, at: 2 });
    expect(Object.keys(withSpot(spots, 'a', null))).toEqual(['b']);
    for (let i = 0; i < 45; i++) spots = withSpot(spots, `k${i}`, { part: 'story', sentence: 0, at: 10 + i });
    expect(Object.keys(spots)).toHaveLength(40);
    expect(spots.a).toBeUndefined();
    expect(parseSpots(JSON.stringify({ ok: { part: 'story', sentence: 2, at: 5 }, bad: { part: 1 }, nil: null }))).toEqual({ ok: { part: 'story', sentence: 2, at: 5 } });
    expect(parseSpots('not json')).toEqual({});
    expect(parseSpots(null)).toEqual({});
  });
});

describe('where each sentence sits in the report', () => {
  const script = listenScript({ ...report, bull: ['  ', 'Leader with 73% awareness.', 'Debt-free'] }, new Date('2026-12-21T12:00:00Z'));
  const part = (id: string) => script.parts.findIndex((p) => p.id === id);
  it('places every sentence (same length as the sentences)', () => {
    for (const p of script.parts) expect(p.places?.length).toBe(p.sentences.length);
  });
  it('points at the name, what they do, the one-liner, the story card and the score', () => {
    expect(placeAt(script, part('intro'), 0)).toEqual({ spot: 'name' });
    const intro = script.parts[part('intro')]!.sentences;
    expect(placeAt(script, part('intro'), intro.findIndex((t) => t.startsWith('What they do')))).toEqual({ spot: 'what-they-do' });
    expect(placeAt(script, part('intro'), intro.findIndex((t) => t.startsWith('In one line')))).toEqual({ spot: 'one-liner' });
    expect(placeAt(script, part('story'), 1)).toEqual({ tab: 'story', spot: 'story' });
    expect(placeAt(script, part('fit'), 0)).toEqual({ spot: 'fit-score' });
  });
  it('sends each graded question to its section on Numbers', () => {
    const fit = script.parts[part('fit')]!;
    const i = fit.sentences.findIndex((t) => t.startsWith('Can it survive'));
    expect(placeAt(script, part('fit'), i)).toEqual({ tab: 'numbers', spot: 'section-growth' });
  });
  it('sends list items to their own line on Risks, by their index in the research (blank lines skipped)', () => {
    const bull = script.parts[part('bull')]!;
    expect(bull.sentences[1]).toMatch(/^First, leader/);
    expect(placeAt(script, part('bull'), 0)).toEqual({ tab: 'risks', spot: 'bull' });
    expect(placeAt(script, part('bull'), 1)).toEqual({ tab: 'risks', spot: 'bull-1' });
    expect(placeAt(script, part('bull'), 2)).toEqual({ tab: 'risks', spot: 'bull-2' });
    const bear = script.parts[part('bear')]!;
    expect(bear.places).toContainEqual({ tab: 'risks', spot: 'must-0' });
    expect(bear.places).toContainEqual({ tab: 'risks', spot: 'kill-0' });
  });
  it('the latest deep dive opens its card; the closing line has no place', () => {
    const withDive = listenScript({ ...report, chapters: [ch(1, '2026-12-01'), ch(3, '2026-12-19', { answer: 'Yes.' })] });
    const d = withDive.parts.findIndex((p) => p.id === 'dive');
    expect(placeAt(withDive, d, 0)).toEqual({ tab: 'dives', spot: 'day-3' });
    expect(placeAt(withDive, withDive.parts.length - 1, 0)).toBeNull();
    expect(placeAt(withDive, 99, 0)).toBeNull();
  });
  it('a dive heard on its own has no places (nothing to show from Today)', () => {
    const dive = diveScript({ ...report, ticker: 'VIC' }, ch(2, '2026-12-20', { findings: ['A'] }));
    expect(placeAt(dive, 0, 0)).toBeNull();
  });
});

describe('voices', () => {
  const v = (name: string, lang: string, extra: object = {}) => ({ name, lang, voiceURI: `${name}|${lang}`, ...extra });
  it('names accents in plain words', () => {
    expect(accentOf('en-GB')).toBe('British English');
    expect(accentOf('en_AU')).toBe('Australian English');
    expect(accentOf('en')).toBe('English');
    expect(accentOf('en-XX')).toBe('English');
  });
  it('trims brand and language from voice names', () => {
    expect(voiceName('Microsoft Aria Online (Natural) - English (United States)')).toBe('Aria');
    expect(voiceName('Google UK English Female')).toBe('UK English Female');
    expect(voiceName('Samantha')).toBe('Samantha');
    expect(voiceName('Daniel (Enhanced)')).toBe('Daniel');
  });
  it('offers English voices only, your accent first, phone voices before online ones, no joke voices or repeats', () => {
    const list = englishVoices([
      v('Thomas', 'fr-FR'), v('Zarvox', 'en-US'), v('Samantha', 'en-US', { localService: true }),
      v('Google US English', 'en-US', { localService: false }), v('Daniel', 'en-GB', { localService: true }),
      v('Daniel', 'en-GB'), v('Karen', 'en-AU'), v('Moira', 'en-IE'),
    ], 'en-GB');
    expect(list.map((x) => `${x.name} · ${x.accent}`)).toEqual([
      'Daniel · British English', 'Samantha · American English', 'US English · American English',
      'Karen · Australian English', 'Moira · Irish English',
    ]);
    expect(englishVoices([v('A', 'en-US'), v('B', 'en-US'), v('C', 'en-US')], 'en-US', 2)).toHaveLength(2);
  });
  it('uses the saved voice only while the phone still has it', () => {
    const voices = [v('Samantha', 'en-US'), v('Daniel', 'en-GB')];
    expect(pickVoice(voices, 'Daniel|en-GB')?.name).toBe('Daniel');
    expect(pickVoice(voices, 'Gone|en-US')).toBeNull();
    expect(pickVoice(voices, null)).toBeNull();
  });
});
