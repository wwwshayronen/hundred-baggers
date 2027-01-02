import { describe, expect, it } from 'vitest';
import { createBack, readEntry, trailAfter, type Entry } from './back.ts';

/** A browser history in miniature: entries, and the events a real one sends (popstate, then hashchange). */
function browser(start: string, state: unknown = null) {
  const entries: { state: unknown; hash: string }[] = [{ state, hash: start }];
  let n = 0;
  let id = 100;
  const later: (() => void)[] = [];
  const shown: string[] = [];
  const visit = (from: string) => {
    back.moved();
    const to = entries[n]!.hash;
    const real = landed;
    if (real !== from && back.arrived(real).show) shown.push(to);
  };
  let landed = start;
  const traverse = (by: number) => {
    const at = n + by;
    if (at < 0 || at >= entries.length || !by) return;
    const from = entries[n]!.hash;
    n = at;
    landed = entries[n]!.hash;
    visit(from);
  };
  const back = createBack({
    state: () => entries[n]!.state,
    hash: () => entries[n]!.hash,
    push: (s) => { entries.splice(n + 1, Infinity, { state: s, hash: entries[n]!.hash }); n++; },
    replace: (s, hash) => { entries[n] = { state: s, hash: hash ?? entries[n]!.hash }; },
    go: (by) => later.push(() => traverse(by)),
    swap: (hash) => later.push(() => { const from = entries[n]!.hash; entries[n] = { state: null, hash }; landed = hash; visit(from); }),
    newId: () => ++id,
  });
  const settle = () => { while (later.length) later.shift()!(); };
  return {
    back, shown, settle,
    hash: () => entries[n]!.hash,
    index: () => n,
    size: () => entries.length,
    press: () => { traverse(-1); settle(); },
    link: (hash: string) => {
      const from = entries[n]!.hash;
      if (from === hash) entries[n] = { state: null, hash };
      else { entries.splice(n + 1, Infinity, { state: null, hash }); n++; }
      landed = hash;
      visit(from);
      settle();
    },
  };
}

/** A sheet as the app uses it: closes by Back or by hand. */
function sheet(b: ReturnType<typeof browser>) {
  const s = { open: true, close: () => {} };
  const forget = b.back.open(() => { s.open = false; });
  s.close = () => { s.open = false; forget(); };
  return s;
}

describe('the phone’s Back', () => {
  it('closes an open sheet and stays on the page', () => {
    const b = browser('#/today');
    b.link('#/report/a');
    const s = sheet(b);
    b.press();
    expect(s.open).toBe(false);
    expect(b.hash()).toBe('#/report/a');
    b.press();
    expect(b.hash()).toBe('#/today');
    expect(b.shown).toEqual(['#/report/a', '#/today']);
  });

  it('after ✕, one press leaves the page: no press does nothing', () => {
    const b = browser('#/today');
    b.link('#/report/a');
    sheet(b).close();
    sheet(b).close();
    expect(b.size()).toBe(3); // the stop is reused, not piled up
    b.press();
    expect(b.hash()).toBe('#/today');
  });

  it('closes the newest of two first', () => {
    const b = browser('#/today');
    b.link('#/portfolio');
    const under = sheet(b);
    const over = sheet(b);
    b.press();
    expect([under.open, over.open]).toEqual([true, false]);
    b.press();
    expect([under.open, b.hash()]).toEqual([false, '#/portfolio']);
  });

  it('closing the top one by hand leaves one press for the one below', () => {
    const b = browser('#/today');
    b.link('#/portfolio');
    const under = sheet(b);
    sheet(b).close();
    b.press();
    expect([under.open, b.hash()]).toEqual([false, '#/portfolio']);
    b.press();
    expect(b.hash()).toBe('#/today');
  });

  it('a link inside a sheet opens its page; Back returns, then leaves in one press', () => {
    const b = browser('#/today');
    b.link('#/portfolio');
    const s = sheet(b);
    b.link('#/report/a');
    s.close(); // the page under it is gone
    b.press();
    expect(b.hash()).toBe('#/portfolio');
    b.press();
    expect(b.hash()).toBe('#/today');
  });

  it('keeps the part of the report you switched to', () => {
    const b = browser('#/today');
    b.link('#/report/a');
    sheet(b).close();
    b.back.rename('#/report/a/numbers');
    const s = sheet(b);
    const before = b.shown.length;
    b.press();
    expect([s.open, b.hash(), b.shown.length]).toEqual([false, '#/report/a/numbers', before]);
    b.press();
    expect(b.hash()).toBe('#/today');
  });

  it('a tap on the tab you are on does not lose your place in line', () => {
    const b = browser('#/today');
    b.link('#/portfolio');
    sheet(b).close();
    b.link('#/portfolio');
    b.press();
    expect(b.hash()).toBe('#/today');
  });
});

describe('← and ✕', () => {
  it('leave the page whatever steps or sheets it had', () => {
    const b = browser('#/today');
    b.link('#/plan');
    sheet(b);
    sheet(b);
    b.back.back('#/portfolio');
    b.settle();
    expect([b.hash(), b.index()]).toEqual(['#/today', 0]);
  });

  it('opened straight from a notification: go to the fallback, also after a sheet', () => {
    const b = browser('#/report/a');
    sheet(b).close();
    b.back.back('#/today');
    b.settle();
    expect([b.hash(), b.index()]).toEqual(['#/today', 0]);
    expect(b.back.at().i).toBe(0);
  });

  it('a page from before this version still knows itself', () => {
    expect(readEntry({ hb: 7 })).toEqual({ hb: 7, i: 0, d: 0, from: null } satisfies Entry);
    expect(readEntry(null)).toBeNull();
  });
});

describe('leaving for good', () => {
  it('returns to the page you came from, so Back can’t reopen what you finished', () => {
    const b = browser('#/today');
    b.link('#/learn');
    b.link('#/lesson/a');
    sheet(b);
    b.back.leaveTo('#/learn');
    b.settle();
    expect(b.hash()).toBe('#/learn');
    b.press();
    expect(b.hash()).toBe('#/today');
  });

  it('takes this page’s place when you came from somewhere else', () => {
    const b = browser('#/today');
    b.link('#/report/a');
    b.link('#/sell/1');
    sheet(b);
    b.back.leaveTo('#/portfolio');
    b.settle();
    expect(b.hash()).toBe('#/portfolio');
    b.press();
    expect(b.hash()).toBe('#/report/a');
  });

  it('a chain of lessons is one page for Back', () => {
    const b = browser('#/today');
    b.link('#/learn');
    b.link('#/lesson/a');
    for (const next of ['#/lesson/b', '#/lesson/c']) { b.back.leaveTo(next); b.settle(); }
    expect(b.hash()).toBe('#/lesson/c');
    b.back.leaveTo('#/learn');
    b.settle();
    expect([b.hash(), b.index()]).toEqual(['#/learn', 1]);
  });
});

describe('steps', () => {
  it('walk back the way you came', () => {
    expect(trailAfter([], 0, 1)).toEqual([0]);
    expect(trailAfter([0], 1, 2)).toEqual([0, 1]);
    expect(trailAfter([0, 1], 2, 1)).toEqual([0]);
  });
  it('never go round in circles', () => {
    // A saved plan opens on its summary: change the answers, and walk forward to the summary again.
    let t = trailAfter([], 2, 0);
    expect(t).toEqual([2]);
    t = trailAfter(t, 0, 1);
    expect(trailAfter(t, 1, 2)).toEqual([]);
  });
});
