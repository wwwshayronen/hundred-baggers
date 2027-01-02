import { describe, expect, it } from 'vitest';
import { cleanTalk, cleanTalkBook, TALK_WORDS_MAX, talkSentence, talksWaiting, whoText, type Talk } from './talks.ts';
import { buildStockFile, fileCount } from './stockFile.ts';

const now = new Date('2026-12-22T10:00:00Z');
const ago = (d: number) => new Date(now.getTime() - d * 864e5).toISOString();
const talk = (o: Partial<Talk> = {}): Talk => ({ id: 't1', at: ago(1), who: 'Dad', lean: 'against', words: 'Too few customers', ...o });

describe('reading talks', () => {
  it('keeps a good one, tidied and capped', () => {
    expect(cleanTalk(talk({ who: '  Uncle   Ben ', words: 'x'.repeat(500) }))).toMatchObject({ who: 'Uncle Ben', words: 'x'.repeat(TALK_WORDS_MAX) });
  });
  it('drops ones without a date or a known lean', () => {
    expect(cleanTalk(talk({ at: 'soon' }))).toBeNull();
    expect(cleanTalk(talk({ lean: 'maybe' as Talk['lean'] }))).toBeNull();
    expect(cleanTalk(null)).toBeNull();
  });
  it('reads the account copy newest first and leaves out empty stocks', () => {
    const b = cleanTalkBook({ r1: { ticker: 'TIDE', talks: { a: talk({ id: 'a', at: ago(5) }), b: talk({ id: 'b', at: ago(1) }), bad: {} } }, r2: { ticker: 'X', talks: {} }, r3: null });
    expect(b.r1!.talks.map((t) => t.id)).toEqual(['b', 'a']);
    expect(Object.keys(b)).toEqual(['r1']);
    expect(cleanTalkBook('nope')).toEqual({});
  });
});

describe('saying who', () => {
  it('reads naturally for a chip, a name and nobody', () => {
    expect(whoText('Partner')).toBe('your partner');
    expect(talkSentence({ who: 'friend', lean: 'for' })).toBe('Your friend liked it');
    expect(talkSentence({ who: 'Dad', lean: 'against' })).toBe('Dad had doubts');
    expect(talkSentence({ who: '', lean: 'mixed' })).toBe('Someone you trust saw both sides');
  });
});

describe('talksWaiting', () => {
  it('reminds from the next day for two weeks, longest wait first', () => {
    const s = (ticker: string, d: number) => ({ ticker, askedAt: ago(d), talks: [] });
    const w = talksWaiting({ a: s('A', 0.2), b: s('B', 2), c: s('C', 9), d: s('D', 20), e: { ticker: 'E', talks: [talk()] } }, now);
    expect(w.map((x) => x.ticker)).toEqual(['C', 'B']);
    expect(talksWaiting({ b: s('B', 2), c: s('C', 9) }, now, 'c').map((x) => x.ticker)).toEqual(['B']);
  });
});

describe('in your file', () => {
  const report = { id: 'r1', ticker: 'TIDE', createdAt: ago(30), fitScore: 7, status: 'new' as const, chapters: [] };
  it('is a moment of yours, with their words quoted', () => {
    const f = buildStockFile({ report, talks: [talk()] }, now);
    expect(f.mine).toBe(1);
    expect(f.moments[0]).toMatchObject({ kind: 'talk', title: 'You talked it over with Dad', detail: 'Dad had doubts', tone: 'bad', quote: { label: 'What they said', text: 'Too few customers' } });
    expect(fileCount({ report, talks: [talk()], days: 1 }, now)).toBe(2);
  });
  it('has no quote when no words were written', () => {
    expect(buildStockFile({ report, talks: [talk({ words: '' })] }, now).moments[0]!.quote).toBeUndefined();
  });
});
