/**
 * What the phone's Back (button or edge swipe) does. Pure: the browser's history comes in as `Env`, so it can be tested.
 *
 * Back takes away what is on top: an open sheet, then the step you're on, then the page. For that, each open sheet and
 * each step forward adds a "stop" to the browser's history (same address, one deeper). Closing with ✕ leaves its stop
 * behind: the next sheet reuses it, and Back walks over it, so no press ever seems to do nothing.
 */
export interface Entry {
  /** The page this entry belongs to. A page and its stops share it. */
  hb: number;
  /** How many pages of the app came before this one. 0: the app was opened here. */
  i: number;
  /** How many stops lie between this entry and its page. */
  d: number;
  /** The address of the page before this one. */
  from: string | null;
}

export interface Env {
  state(): unknown;
  hash(): string;
  push(state: Entry): void;
  /** Rewrites the current entry, optionally with another address. */
  replace(state: Entry, hash?: string): void;
  go(n: number): void;
  /** Opens an address in place of the current entry (a hashchange follows). */
  swap(hash: string): void;
  newId(): number;
}

export function readEntry(state: unknown): Entry | null {
  const s = state as Partial<Entry> | null;
  if (!s || typeof s.hb !== 'number') return null;
  return { hb: s.hb, i: s.i ?? 0, d: s.d ?? 0, from: s.from ?? null };
}

export function createBack(env: Env) {
  const layers: { close: () => void }[] = [];
  let here = env.hash();
  let cur = readEntry(env.state());
  if (!cur) env.replace((cur = { hb: env.newId(), i: 0, d: 0, from: null }));
  let at: Entry = cur;
  /** A change of address that is ours to undo, not a page to show. */
  let ignored: string | null = null;
  let onLanding: (() => void) | null = null;
  let swapping = false;

  const leave = () => env.go(-(at.d + 1));
  const swap = (hash: string) => {
    const now = () => { swapping = true; env.swap(hash); };
    if (!at.d) return now();
    onLanding = now; // first down to the page itself, so none of its stops stay behind
    env.go(-at.d);
  };

  return {
    at: () => at,
    here: () => here,

    /** Something opened on top of the page. Returns how to forget it, for when it closes any other way than Back. */
    open(close: () => void): () => void {
      const layer = { close };
      layers.push(layer);
      if (at.d < layers.length) env.push((at = { ...at, d: at.d + 1 }));
      return () => {
        const n = layers.indexOf(layer);
        if (n >= 0) layers.splice(n, 1);
      };
    },

    /** popstate: the browser moved to another entry (or a link replaced this one with itself). */
    moved() {
      const to = readEntry(env.state());
      if (!to) {
        if (env.hash() === here) env.replace(at); // tapped a link to this very page: keep its place in line
        return;
      }
      if (to.hb !== at.hb) {
        if (env.hash() === here) at = to; // no hashchange will tell
        return;
      }
      const was = at;
      at = to;
      if (env.hash() !== here) {
        // The address changed while a stop was on top (another tab of the report): the page keeps the newest one.
        ignored = env.hash();
        env.replace(at, here);
      }
      if (onLanding) {
        const then = onLanding;
        onLanding = null;
        return then();
      }
      if (to.d >= was.d) return;
      let closed = false;
      while (layers.length > to.d) {
        closed = true;
        layers.pop()!.close();
      }
      if (!closed) env.go(-1); // a stop nobody needs any more
    },

    /** hashchange to `hash`. Says whether there is a page to show, and whether you came back to it. */
    arrived(hash: string): { show: boolean; left: number; known: boolean } {
      const left = at.hb;
      if (ignored !== null && hash === ignored) {
        ignored = null;
        return { show: false, left, known: true };
      }
      const to = readEntry(env.state());
      if (to) at = to;
      else {
        at = swapping ? { ...at, hb: env.newId(), d: 0 } : { hb: env.newId(), i: at.i + 1, d: 0, from: here };
        env.replace(at);
      }
      swapping = false;
      here = env.hash();
      return { show: true, left, known: !!to };
    },

    /** The address follows what you're looking at, without a new page. */
    rename(hash: string) {
      here = hash;
      env.replace(at, hash);
    },

    /** ← and ✕: the page you came from, whatever is open on this one. Opened straight from a link: `fallback`. */
    back(fallback: string) {
      if (at.i > 0) leave();
      else if (fallback !== here) swap(fallback);
    },

    /** Done with this page, on to `hash`: returns to it if you came from there, else opens it in this page's place. */
    leaveTo(hash: string) {
      if (at.i > 0 && at.from === hash) leave();
      else if (hash !== here) swap(hash);
    },
  };
}

/**
 * The steps Back walks through, oldest first, after going from step `from` to step `to`. Going to a step you've been
 * on cuts the trail there, so Back never goes round in circles.
 */
export function trailAfter(trail: readonly number[], from: number, to: number): number[] {
  if (from === to) return [...trail];
  const seen = trail.indexOf(to);
  return seen >= 0 ? trail.slice(0, seen) : [...trail, from];
}
