import { describe, expect, it } from 'vitest';
import { LESSONS } from './course.ts';
import {
  DRAFT_TTL, NO_CHANGE, SELL_REASONS, addKept, canSellPart, changedDetail, changedVerdict, findReason, slotMovedOn, readDraft, swapCompareLink, toggleTick, keptList, keptSummary, lastKeptLine, lastStory, sellGuide, sellSteps, soldLine, soldNote, soldReasonText, soldRecord, soldShort, onBuyBack, ownedBefore, pastSales, readEarlier, type SellContext,
} from './sellCheck.ts';

const DAY = 864e5;
const now = Date.parse('2026-12-06T12:00:00Z');
const ago = (d: number) => new Date(now - d * DAY).toISOString();
const base: SellContext = { reportId: 'd4', addedAt: ago(180), keepLen: 2, rethinkLen: 1 };

describe('sell check', () => {
  it('lists every reason once, with plain labels', () => {
    const ids = SELL_REASONS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(findReason('price-drop')?.label).toBe('The price dropped a lot');
    expect(findReason(null)).toBeNull();
  });

  it('leans toward holding on price moves and toward selling on a broken story or a money need', () => {
    expect(sellGuide('price-drop', base, now).leaning).toBe('hold');
    expect(sellGuide('big-gain', base, now).leaning).toBe('hold');
    expect(sellGuide('story-broke', base, now).leaning).toBe('sell-ok');
    expect(sellGuide('need-money', base, now).leaning).toBe('sell-ok');
    expect(sellGuide('better-idea', base, now).leaning).toBe('depends');
  });

  it('never uses advice words like "you should"', () => {
    for (const r of SELL_REASONS) {
      const g = sellGuide(r.id, base, now);
      expect([g.title, g.body, ...g.questions].join(' ')).not.toMatch(/you should|buy now|sell now/i);
    }
  });

  it('points to the story check when the holding was never checked', () => {
    const g = sellGuide('price-drop', base, now);
    expect(g.offerStoryCheck).toBe(true);
    expect(g.storyLine?.tone).toBe('none');
  });

  it('quotes the last check-up when it lines up with the research', () => {
    const good = { ...base, storyCheck: { at: ago(10), keep: ['good', 'good'], rethink: ['good'] } } as SellContext;
    expect(sellGuide('price-drop', good, now).storyLine).toMatchObject({ tone: 'good' });
    const broken = { ...base, storyCheck: { at: ago(10), keep: ['good', 'bad'], rethink: ['good'] } } as SellContext;
    expect(sellGuide('unsure', broken, now).storyLine?.tone).toBe('bad');
    const old = { ...base, storyCheck: { at: ago(120), keep: ['good', 'good'], rethink: ['good'] } } as SellContext;
    expect(sellGuide('price-drop', old, now).storyLine?.text).toMatch(/while ago/);
  });

  it('ignores a check-up that no longer matches the research lists', () => {
    const changed = { ...base, storyCheck: { at: ago(10), keep: ['good'], rethink: [] } } as SellContext;
    expect(lastStory(changed)).toBeNull();
    expect(sellGuide('price-drop', changed, now).storyLine).toMatchObject({ tone: 'none', text: expect.stringMatching(/last checked the story on/) });
  });

  it('links only to places that exist', () => {
    const lessonIds = LESSONS.map((l) => l.id);
    for (const r of SELL_REASONS) {
      for (const l of sellGuide(r.id, base, now).links) {
        if (l.to.name === 'lesson') expect(lessonIds).toContain(l.to.id);
        if (l.to.name === 'compare' || l.to.name === 'report') expect(l.to.name === 'compare' ? l.to.a : l.to.id).toBe('d4');
      }
    }
  });

  it('skips the thinking step for a mistake', () => {
    expect(sellSteps('mistake')).toEqual(['why', 'decide']);
    expect(sellSteps('price-drop')).toEqual(['why', 'think', 'decide']);
    expect(sellSteps(null)).toHaveLength(3);
  });

  it('writes a short "why I sold" note for the watchlist', () => {
    expect(soldNote('price-drop', '')).toBe('Sold — the price dropped a lot.');
    expect(soldNote('story-broke', '  Lost  their biggest customer ')).toBe('Sold — something about the company changed. Lost their biggest customer');
    expect(soldNote('mistake', '')).toBe('Removed — added by mistake.');
    expect(soldNote('unsure', '')).toBe('Sold — I’m just not sure about it anymore.'); // keeps a capital “I”
    expect(soldNote('unsure', 'x'.repeat(400)).length).toBe(300);
  });
});

describe('remembering the call', () => {
  it('keeps the newest ten "kept it" moments, oldest first, and never counts a mistake', () => {
    let list = addKept(undefined, { at: ago(5), reason: 'price-drop' });
    list = addKept(list, { at: ago(9), reason: 'unsure' });
    expect(list.map((k) => k.reason)).toEqual(['unsure', 'price-drop']);
    expect(addKept(list, { at: ago(1), reason: 'mistake' })).toHaveLength(2);
    for (let i = 0; i < 12; i++) list = addKept(list, { at: ago(4 - i * 0.01), reason: 'big-gain' });
    expect(list).toHaveLength(10);
    expect(list[list.length - 1]!.at).toBe(ago(4 - 11 * 0.01));
  });

  it('describes kept moments newest first, in plain words', () => {
    const kept = [{ at: ago(23), reason: 'price-drop' }, { at: ago(0.2), reason: 'unsure' }];
    expect(keptList(kept, now)).toEqual([
      { when: 'Today', text: 'I’m just not sure about it anymore', part: false },
      { when: `${new Date(ago(23)).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}`, text: 'The price dropped a lot', part: false },
    ]);
    expect(keptList([{ at: ago(1), reason: 'need-money', part: true }], now)[0]).toMatchObject({ text: 'Needed money — sold only part', part: true });
    expect(keptList([{ at: ago(2), reason: 'something-new' }], now)[0]!.text).toBe('Thought about selling');
    expect(keptSummary(undefined)).toBeNull();
    expect(keptSummary([{ at: ago(3), reason: 'unsure' }])).toBe('You thought about selling once and kept it.');
    expect(keptSummary(kept)).toMatch(/^You thought about selling twice and kept it each time\. Holding through drops/);
  });

  it('reminds you of the last time you were here', () => {
    expect(lastKeptLine([], now)).toBeNull();
    expect(lastKeptLine([{ at: ago(40), reason: 'big-gain' }, { at: ago(1), reason: 'price-drop' }], now))
      .toBe('You were here yesterday too (the price dropped a lot) and kept it.');
    expect(lastKeptLine([{ at: ago(1), reason: 'need-money', part: true }], now))
      .toBe('You were here yesterday too (I need the money) and sold only part.');
  });

  it('reads a sold note without repeating "Sold"', () => {
    expect(soldReasonText('Sold — the price dropped a lot. Panic')).toBe('The price dropped a lot. Panic');
    expect(soldReasonText('Too pricey')).toBe('Too pricey');
  });

  it('records a sell with how long you held it — but not a mistake', () => {
    expect(soldRecord('mistake', { addedAt: ago(10), note: '' }, {}, now)).toBeNull();
    const s = soldRecord('story-broke', { addedAt: ago(160), note: '' }, {}, now)!;
    expect(s).toEqual({ at: new Date(now).toISOString(), addedAt: ago(160), reason: 'story-broke', note: '' });
    expect(soldShort(s)).toBe('Sold after 5 months');
    expect(soldLine(s, now)).toBe('You sold it today, after 5 months');
    expect(soldLine({ ...s, at: ago(30), addedAt: ago(30) }, now)).toMatch(/^You sold it on .+, the same day you bought it$/);
    expect(soldShort({ ...s, addedAt: s.at })).toBe('Sold the day you bought it');
  });
});

describe('sharper per reason', () => {
  const rethink = ['Growth stays under 15% for two years', 'Takes on new debt for another big purchase.', 'A large shipping line builds its own tracker'];

  it('turns ticked "rethink if" items into the method’s own sell signal', () => {
    expect(changedVerdict(NO_CHANGE, 3)).toBeNull();
    expect(changedVerdict({ ticked: [1], other: false }, 3)).toMatchObject({ tone: 'bad', title: 'That’s on your “rethink if” list' });
    expect(changedVerdict({ ticked: [0, 2], other: true }, 3)?.title).toBe('2 things on your “rethink if” list happened');
    expect(changedVerdict({ ticked: [], other: true }, 3)).toMatchObject({ tone: 'ok', title: 'It’s not on the research’s list' });
    expect(changedVerdict({ ticked: [7], other: false }, 3)).toBeNull(); // research changed since: stale ticks don't count
    for (const v of [changedVerdict({ ticked: [0], other: false }, 3), changedVerdict({ ticked: [], other: true }, 3)]) {
      expect(`${v!.title} ${v!.body}`).not.toMatch(/you should|sell now|buy now/i);
    }
  });

  it('toggles ticks and keeps them in order', () => {
    let p = toggleTick(NO_CHANGE, 2);
    p = toggleTick(p, 0);
    expect(p.ticked).toEqual([0, 2]);
    expect(toggleTick(p, 2).ticked).toEqual([0]);
    expect(NO_CHANGE.ticked).toEqual([]); // never mutated
  });

  it('puts what happened into the sold note', () => {
    const d = changedDetail({ ticked: [1, 0], other: true }, rethink);
    expect(d).toBe('growth stays under 15% for two years; takes on new debt for another big purchase; something not on the research’s list');
    expect(soldNote('story-broke', 'Bought a rival', 300, changedDetail({ ticked: [1], other: false }, rethink)))
      .toBe('Sold — something about the company changed: takes on new debt for another big purchase. Bought a rival');
    expect(soldNote('better-idea', '', 300, 'swapping to QUIL')).toBe('Sold — I found a better idea: swapping to QUIL.');
    expect(soldNote('mistake', '', 300, 'ignored')).toBe('Removed — added by mistake.');
    expect(changedDetail(NO_CHANGE, rethink)).toBe('');
  });

  it('opens Compare with both stocks once you pick the other one', () => {
    expect(swapCompareLink('d4', null, 'TIDE').to).toEqual({ name: 'compare', a: 'd4' });
    const l = swapCompareLink('d4', { id: 'd5', ticker: 'QUIL' }, 'TIDE');
    expect(l.label).toBe('Compare TIDE and QUIL');
    expect(l.to).toEqual({ name: 'compare', a: 'd4', b: 'd5' });
  });

  it('gives each sharper reason its own step', () => {
    expect(sellGuide('story-broke', base, now).extra).toBe('changed');
    expect(sellGuide('better-idea', base, now).extra).toBe('swap');
    expect(sellGuide('price-drop', base, now).extra).toBeNull();
    expect(sellGuide('need-money', base, now).body).toMatch(/selling only what you need/);
    expect(SELL_REASONS.filter((r) => canSellPart(r.id)).map((r) => r.id)).toEqual(['need-money']);
  });
});

describe('coming back to an unfinished check', () => {
  const good = { reportId: 'd4', reason: 'better-idea', step: 1, choice: null, words: 'hi', changed: NO_CHANGE, other: { id: 'd5', ticker: 'QUIL' }, at: now - 60e3 };
  it('resumes a recent draft for the same holding', () => {
    expect(readDraft(JSON.stringify(good), 'd4', now)).toMatchObject({ reason: 'better-idea', step: 1, other: { id: 'd5', ticker: 'QUIL' } });
  });
  it('ignores stale, foreign or broken drafts', () => {
    expect(readDraft(null, 'd4', now)).toBeNull();
    expect(readDraft('{not json', 'd4', now)).toBeNull();
    expect(readDraft(JSON.stringify(good), 'p3', now)).toBeNull();
    expect(readDraft(JSON.stringify({ ...good, at: now - DRAFT_TTL - 1 }), 'd4', now)).toBeNull();
    expect(readDraft(JSON.stringify({ ...good, reason: 'yolo' }), 'd4', now)).toBeNull();
  });
  it('clamps what it can’t trust', () => {
    const d = readDraft(JSON.stringify({ ...good, reason: 'mistake', step: 9, choice: 'part', words: 'x'.repeat(500), changed: { ticked: [1, 'a', -2], other: 1 } }), 'd4', now)!;
    expect(d.step).toBe(1); // "mistake" has two steps
    expect(d.choice).toBeNull(); // "sell part" only exists for a money need
    expect(d.words).toHaveLength(240);
    expect(d.changed).toEqual({ ticked: [1], other: true });
  });
});

describe('sell check — polish (M4)', () => {
  it('recaps your reason, the method’s lean and what you found', async () => {
    const { sellRecap } = await import('./sellCheck.ts');
    expect(sellRecap('mistake', { ticked: 0, changedOther: false, other: null })).toEqual([]);
    const drop = sellRecap('price-drop', { ticked: 0, changedOther: false, other: null });
    expect(drop.map((r) => r.value)).toEqual(['The price dropped a lot', 'Usually a reason to hold']);
    expect(drop[1]!.tone).toBe('good');
    expect(sellRecap('story-broke', { ticked: 2, changedOther: false, other: null })[2]).toEqual({ label: 'What happened', value: '2 things on its “rethink if” list', tone: 'bad' });
    expect(sellRecap('story-broke', { ticked: 0, changedOther: true, other: null })[2]!.value).toBe('Something not on the research’s list');
    expect(sellRecap('story-broke', { ticked: 0, changedOther: false, other: null, listLen: 0 })).toHaveLength(2);
    expect(sellRecap('better-idea', { ticked: 0, changedOther: false, other: 'QUIL' })[2]).toEqual({ label: 'Instead', value: 'QUIL' });
  });

  it('moves through radios with arrow keys, wrapping, and ignores other keys', async () => {
    const { radioMove } = await import('./sellCheck.ts');
    expect(radioMove('ArrowDown', 0, 3)).toBe(1);
    expect(radioMove('ArrowDown', 2, 3)).toBe(0);
    expect(radioMove('ArrowUp', 0, 3)).toBe(2);
    expect(radioMove('ArrowLeft', -1, 3)).toBe(2);
    expect(radioMove('ArrowRight', -1, 3)).toBe(0);
    expect(radioMove('End', 0, 7)).toBe(6);
    expect(radioMove('Home', 5, 7)).toBe(0);
    expect(radioMove('Enter', 0, 3)).toBeNull();
    expect(radioMove('ArrowDown', 0, 0)).toBeNull();
  });

  it('never claims every big winner crashed', () => {
    expect(sellGuide('price-drop', base, now).body).not.toMatch(/almost every|every 100-bagger/i);
  });
});

describe('buying back a stock you sold', () => {
  const first = { at: ago(200), addedAt: ago(400), reason: 'price-drop', why: 'Sold — the price dropped a lot.' };
  const second = { at: ago(30), addedAt: ago(100), reason: 'story-broke' };

  it('moves the sale to the earlier ones, oldest first, and starts clean', () => {
    expect(onBuyBack({ sold: first })).toEqual({ sold: undefined, earlier: [first] });
    expect(onBuyBack({ sold: second, earlier: [first] })).toEqual({ sold: undefined, earlier: [first, second] });
    expect(onBuyBack({})).toEqual({ sold: undefined, earlier: undefined });
  });
  it('counts a sale once, even if it is in both places', () => {
    expect(pastSales({ sold: first, earlier: [first] })).toEqual([first]);
  });
  it('skips an unreadable earlier sale', () => {
    expect(readEarlier([null, { at: ago(3) }, first])).toEqual([first]);
    expect(readEarlier('x')).toBeUndefined();
    expect(readEarlier([])).toBeUndefined();
  });
  it('reminds you when and why it left, with a question that fits', () => {
    expect(ownedBefore({ sold: first }, now)).toMatchObject({
      line: expect.stringMatching(/^You sold it on .+, after 6 months\.$/), why: { label: 'Why you sold', text: 'The price dropped a lot.' }, ask: expect.stringContaining('about the price'),
    });
    const twice = ownedBefore({ sold: second, earlier: [first] }, now)!;
    expect(twice.line).toMatch(/^You’ve sold it twice before\. You sold it on /);
    expect(twice.why!.text).toBe('Something about the company changed.');
    expect(ownedBefore({ decisionNote: 'Too expensive' }, now)).toBeNull();
  });
  it('never shows a later note as why you sold', () => {
    expect(ownedBefore({ sold: second, decisionNote: 'Waiting for results' }, now)!.why!.text).toBe('Something about the company changed.');
    expect(ownedBefore({ sold: second, decisionNote: 'Sold — they lost a client.' }, now)!.why!.text).toBe('They lost a client.');
  });
  it('says nothing about why for a swap without a reason', () => {
    expect(ownedBefore({ sold: { ...second, reason: 'better-idea', swappedFor: 'NWND', why: 'Sold — swapped for NWND.' } }, now)!.why).toBeNull();
  });
});

describe('the slot changed hands while you were comparing', () => {
  const now = Date.parse('2027-01-01T10:00:00Z');
  const raw = (at: number) => JSON.stringify({ reportId: 'd4', reason: 'better-idea', step: 1, at });
  it('knows a check was about a stock that has left', () => {
    expect(slotMovedOn(raw(now - 60e3), 'demo-nwnd', now)).toBe(true);
    expect(slotMovedOn(raw(now - 60e3), 'd4', now)).toBe(false);
  });
  it('ignores an old, missing or broken draft', () => {
    expect(slotMovedOn(raw(now - 864e5), 'demo-nwnd', now)).toBe(false);
    expect(slotMovedOn(null, 'demo-nwnd', now)).toBe(false);
    expect(slotMovedOn('{', 'demo-nwnd', now)).toBe(false);
    expect(slotMovedOn('null', 'demo-nwnd', now)).toBe(false);
  });
});
