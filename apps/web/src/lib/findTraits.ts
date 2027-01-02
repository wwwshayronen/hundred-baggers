import type { CheckStatus, Grade, MetricKey, Report, SectionId } from '@hb/shared';
import { listingFor } from './howToBuy.ts';

/**
 * "Find by what matters to you" — pick the traits you care about (from the course's 100-bagger
 * checklist and the research's five questions) and see which researched companies have them.
 * Pure: the screen, the report and tests all read from here.
 */

/** The research facts a trait is read from — kept on each report summary so the list needs no extra loads. */
export interface TraitFacts {
  exchange?: string;
  /** Checklist line → status (pass / unclear / fail), by checklist key. */
  checks?: Partial<Record<string, CheckStatus>>;
  /** Section → grade, from the five questions. */
  grades?: Partial<Record<SectionId, Grade>>;
  /** What your research filters look at (Setup). Null = the research couldn't find it. */
  sector?: string;
  marketCapUsd?: number | null;
  roicPct?: number | null;
  insiderPct?: number | null;
}

/** Has it (`yes`), not proven / only okay (`maybe`), or doesn't (`no`). `unknown` = the research doesn't say. */
export type TraitHas = 'yes' | 'maybe' | 'no' | 'unknown';

export type TraitGroup = 'business' | 'future' | 'owners' | 'buying';
export const TRAIT_GROUPS: { id: TraitGroup; label: string }[] = [
  { id: 'business', label: 'The business today' },
  { id: 'future', label: 'Its future' },
  { id: 'owners', label: 'Owners and price' },
  { id: 'buying', label: 'Buying it' },
];

export type TraitId =
  | 'growing' | 'profitable' | 'highRoic' | 'safe'
  | 'runway' | 'moat' | 'coffeeCan'
  | 'owners' | 'price'
  | 'easyBuy';

export interface Trait {
  id: TraitId;
  group: TraitGroup;
  /** Chip label: a short "it …" phrase. */
  label: string;
  /** Why a 100-bagger hunter cares, in one plain line. */
  why: string;
  /** Where the answer comes from in the research, said plainly. */
  from: string;
  /** Words for each answer on a result row ("Not proven yet", "Only okay"). */
  words: Record<Exclude<TraitHas, 'yes'>, string>;
  read: (f: TraitFacts) => TraitHas;
}

const fromCheck = (key: string) => (f: TraitFacts): TraitHas => {
  const s = f.checks?.[key];
  return s === 'pass' ? 'yes' : s === 'unclear' ? 'maybe' : s === 'fail' ? 'no' : 'unknown';
};
const fromGrade = (id: SectionId) => (f: TraitFacts): TraitHas => {
  const g = f.grades?.[id];
  return g === 'good' ? 'yes' : g === 'ok' ? 'maybe' : g === 'bad' ? 'no' : 'unknown';
};
const CHECK_WORDS = { maybe: 'Not proven yet', no: 'No', unknown: 'Not checked' };
const GRADE_WORDS = { maybe: 'Only okay', no: 'Weak', unknown: 'Not graded' };

export const TRAITS: Trait[] = [
  { id: 'growing', group: 'business', label: 'Growing strongly', read: fromGrade('growth'), words: GRADE_WORDS,
    why: 'A company can only grow 100× if its sales keep climbing for years.', from: 'Graded Strong on “Is it growing?”' },
  { id: 'profitable', group: 'business', label: 'Makes real money', read: fromGrade('profitability'), words: GRADE_WORDS,
    why: 'Profit, not just sales, is what the share price follows in the long run.', from: 'Graded Strong on “Does it make real money?”' },
  { id: 'highRoic', group: 'business', label: 'Earns a lot on its money', read: fromCheck('highRoic'), words: CHECK_WORDS,
    why: 'A business that earns a lot on each dollar it puts back in can grow without borrowing.', from: 'Proven on the checklist line “Earns a lot on its money”' },
  { id: 'safe', group: 'business', label: 'Can survive bad times', read: fromGrade('safety'), words: GRADE_WORDS,
    why: 'Little debt and cash in the bank mean a bad year is a dip, not the end.', from: 'Graded Strong on “Can it survive bad times?”' },
  { id: 'runway', group: 'future', label: 'Long runway to grow', read: fromCheck('runway'), words: CHECK_WORDS,
    why: 'It has only won a small slice of what it could sell, so there is room to grow for decades.', from: 'Proven on the checklist line “Long runway to grow”' },
  { id: 'moat', group: 'future', label: 'Hard to copy', read: fromCheck('moat'), words: CHECK_WORDS,
    why: 'If rivals can’t easily copy it, its profits are protected while it grows.', from: 'Proven on the checklist line “Hard to copy”' },
  { id: 'coffeeCan', group: 'future', label: 'Could hold it 10+ years', read: fromCheck('coffeeCan'), words: CHECK_WORDS,
    why: 'Almost every 100-bagger took 10 to 25 years — you have to be able to sit through it.', from: 'Proven on the checklist line “Could you hold it 10+ years?”' },
  { id: 'owners', group: 'owners', label: 'Founders own a lot', read: fromCheck('ownerOperator'), words: CHECK_WORDS,
    why: 'Bosses who own a big stake win and lose with you, so they tend to think long-term.', from: 'Proven on the checklist line about founders and insiders owning a lot' },
  { id: 'price', group: 'owners', label: 'Reasonable price', read: fromCheck('valuation'), words: CHECK_WORDS,
    why: 'Paying too much can wipe out years of the company’s growth.', from: 'Proven on the checklist line “Reasonable price”' },
  { id: 'easyBuy', group: 'buying', label: 'Easy to buy', words: { maybe: 'Check your broker', no: 'Harder to buy', unknown: 'Check your broker' },
    why: 'Listed on a main US exchange, so almost any broker app sells it, in dollars. It says nothing about how good the company is — only how simple buying is.', from: 'Where it trades, from the research',
    read: (f) => {
      if (!f.exchange) return 'unknown';
      const k = listingFor(f.exchange).kind;
      return k === 'us' ? 'yes' : k === 'unknown' ? 'unknown' : 'no';
    } },
];

const BY_ID = new Map(TRAITS.map((t) => [t.id, t]));
export const traitById = (id: string): Trait | undefined => BY_ID.get(id as TraitId);
export const isTraitId = (id: string): id is TraitId => BY_ID.has(id as TraitId);

/** Keeps known trait ids, once each, in the catalogue's order (so URLs and saved picks stay tidy). */
export function cleanTraits(ids: readonly string[]): TraitId[] {
  const want = new Set(ids);
  return TRAITS.filter((t) => want.has(t.id)).map((t) => t.id);
}

/** Ready-made starting points for someone who doesn't know what to pick yet. */
export interface TraitPreset { id: string; title: string; line: string; traits: TraitId[] }
export const TRAIT_PRESETS: TraitPreset[] = [
  { id: 'course', title: 'What the course says matters most', line: 'Room to grow, earns a lot, founders own a lot', traits: ['highRoic', 'runway', 'owners'] },
  { id: 'steady', title: 'Steady through bad times', line: 'Makes real money and can survive a bad year', traits: ['profitable', 'safe'] },
  { id: 'price', title: 'Good business, sensible price', line: 'Hard to copy, at a reasonable price', traits: ['moat', 'price'] },
  { id: 'easy', title: 'Simple to buy', line: 'On a main US exchange, and growing strongly', traits: ['easyBuy', 'growing'] },
];

/** The facts a trait is read from, taken from a full report (the server keeps the same on each summary). */
export function traitFacts(r: Pick<Report, 'exchange' | 'checklist' | 'sections'> & Partial<Pick<Report, 'sector'>>): TraitFacts {
  const checks: Record<string, CheckStatus> = {};
  for (const c of r.checklist ?? []) checks[c.key] = c.status;
  const grades: Partial<Record<SectionId, Grade>> = {};
  for (const s of r.sections ?? []) grades[s.id] = s.grade;
  const metrics = (r.sections ?? []).flatMap((s) => s.metrics ?? []);
  const value = (key: MetricKey) => metrics.find((m) => m.key === key)?.value ?? null;
  return {
    exchange: r.exchange, checks, grades,
    sector: r.sector, marketCapUsd: value('marketCap'), roicPct: value('roic'), insiderPct: value('insiderOwnership'),
  };
}

export interface TraitRow<R> {
  item: R;
  /** One entry per picked trait, in the picked order. */
  has: { trait: Trait; has: TraitHas }[];
  /** How many picked traits it has (`yes`). */
  hits: number;
}

export interface TraitResult<R> {
  /** Has every picked trait, best fit first. */
  all: TraitRow<R>[];
  /** Has all but one, best fit first. With one trait picked there are no near misses. */
  close: TraitRow<R>[];
  /** How many companies the research covers at all. */
  total: number;
}

type Scored = { fitScore: number; createdAt: string };

/** Which companies have every picked trait, and which miss by one. */
export function findByTraits<R extends Scored>(items: readonly R[], picked: readonly TraitId[], facts: (r: R) => TraitFacts | undefined): TraitResult<R> {
  const traits = picked.map((id) => BY_ID.get(id)).filter((t): t is Trait => !!t);
  const rows: TraitRow<R>[] = items.map((item) => {
    const f = facts(item) ?? {};
    const has = traits.map((trait) => ({ trait, has: trait.read(f) }));
    return { item, has, hits: has.filter((h) => h.has === 'yes').length };
  });
  const order = (a: TraitRow<R>, b: TraitRow<R>) => b.item.fitScore - a.item.fitScore || b.item.createdAt.localeCompare(a.item.createdAt);
  const n = traits.length;
  return {
    all: n ? rows.filter((r) => r.hits === n).sort(order) : [],
    close: n > 1 ? rows.filter((r) => r.hits === n - 1).sort(order) : [],
    total: items.length,
  };
}

/** How many companies have each trait on its own — shown on the chips so you can see what's rare. */
export function traitCounts<R>(items: readonly R[], facts: (r: R) => TraitFacts | undefined): Record<TraitId, number> {
  const out = Object.fromEntries(TRAITS.map((t) => [t.id, 0])) as Record<TraitId, number>;
  for (const it of items) {
    const f = facts(it) ?? {};
    for (const t of TRAITS) if (t.read(f) === 'yes') out[t.id]++;
  }
  return out;
}

/**
 * How many companies would be left if you added each trait to your picks, so a tap never surprises you.
 * With nothing picked that is simply how many have it. A picked trait keeps today's count.
 */
export function countsIfAdded<R extends Scored>(items: readonly R[], picked: readonly TraitId[], facts: (r: R) => TraitFacts | undefined): Record<TraitId, number> {
  if (!picked.length) return traitCounts(items, facts);
  return traitCounts(findByTraits(items, picked, facts).all.map((r) => r.item), facts);
}

/** When nothing has every pick: the one to let go of that brings back the most companies. Null if none does. */
export function pickToDrop<R extends Scored>(items: readonly R[], picked: readonly TraitId[], facts: (r: R) => TraitFacts | undefined): { trait: Trait; left: number } | null {
  if (picked.length < 2) return null;
  let best: { trait: Trait; left: number } | null = null;
  for (const id of picked) {
    const trait = BY_ID.get(id);
    const left = findByTraits(items, picked.filter((x) => x !== id), facts).all.length;
    if (trait && left > (best?.left ?? 0)) best = { trait, left };
  }
  return best;
}

/** The line that stays at the bottom while you pick: who's left right now, and the button to see them. */
export function pickingLine(r: TraitResult<{ ticker: string }>, picked: number): { head: string; sub: string; button: string | null } {
  const names = (rows: TraitRow<{ ticker: string }>[]) => {
    const t = rows.slice(0, 3).map((x) => x.item.ticker);
    return rows.length > 3 ? `${t.join(', ')} and ${rows.length - 3} more` : t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')} and ${t.at(-1)}`;
  };
  const head = r.all.length || picked > 1 ? resultHeadline(r, picked) : 'No company has it yet';
  if (r.all.length) return { head, sub: names(r.all), button: r.all.length === 1 ? 'See it' : 'See them' };
  if (r.close.length) return { head, sub: `${r.close.length === 1 ? 'Closest' : `${r.close.length} miss just one`}: ${names(r.close)}`, button: 'See closest' };
  return { head, sub: picked > 1 ? 'None comes close. Try fewer traits.' : 'Try another trait.', button: null };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A starting point's count, said plainly: "3" / "None yet", with a full sentence for screen readers. */
export function presetCount(n: number): { text: string; label: string } {
  if (n <= 0) return { text: 'None yet', label: 'No company has all of these yet — shows the closest' };
  return { text: String(n), label: `${plural(n, 'company', 'companies')} ${n === 1 ? 'has' : 'have'} all of these` };
}

/** How to read the marks on a row — the legend in "What these mean". */
export const MARK_LEGEND: { has: TraitHas; word: string; line: string }[] = [
  { has: 'yes', word: 'Has it', line: 'The research proves it — a checklist line passed or a question graded Strong.' },
  { has: 'maybe', word: 'Not proven yet · Only okay', line: 'The research isn’t sure yet, or the answer was middling.' },
  { has: 'no', word: 'No · Weak', line: 'The research found it doesn’t, or found it weak.' },
];

/** The headline over the results: "3 of 21 companies have all 3". */
export function resultHeadline(r: TraitResult<unknown>, picked: number): string {
  if (!picked) return '';
  const what = picked === 1 ? 'have it' : picked === 2 ? 'have both' : `have all ${picked}`;
  if (!r.all.length) return picked === 1 ? 'None of the companies Claude researched has it yet' : `No company ${picked === 2 ? 'has both' : `has all ${picked}`} yet`;
  return `${r.all.length} of ${plural(r.total, 'company', 'companies')} ${r.all.length === 1 ? what.replace('have', 'has') : what}`;
}

/** The line on a near miss: "Misses: Long runway to grow (not proven yet)". */
export function missLine(row: TraitRow<unknown>): string {
  const miss = row.has.filter((h) => h.has !== 'yes');
  return miss.map((m) => `${m.trait.label} (${m.trait.words[m.has as Exclude<TraitHas, 'yes'>].toLowerCase()})`).join(', ');
}

/** A short accessible sentence for a row: "Has Long runway to grow and Earns a lot on its money. Hard to copy: not proven yet." */
export function rowSentence(row: TraitRow<unknown>): string {
  const yes = row.has.filter((h) => h.has === 'yes').map((h) => h.trait.label);
  const no = row.has.filter((h) => h.has !== 'yes').map((h) => `${h.trait.label}: ${h.trait.words[h.has as Exclude<TraitHas, 'yes'>].toLowerCase()}`);
  const join = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  return [yes.length ? `Has ${join(yes)}.` : '', ...no.map((x) => `${x}.`)].filter(Boolean).join(' ');
}

/** Every trait a company has, in the catalogue's order. */
export function traitsHad(f: TraitFacts | undefined): Trait[] {
  return TRAITS.filter((t) => t.read(f ?? {}) === 'yes');
}

/** How a company matches the traits you look for: "Has 2 of the 3 things you look for". */
export interface TraitMatch { has: { trait: Trait; has: TraitHas }[]; hits: number; total: number; line: string }
export function matchPicks(f: TraitFacts | undefined, picked: readonly TraitId[]): TraitMatch | null {
  const traits = cleanTraits(picked).map((id) => BY_ID.get(id)!);
  if (!traits.length) return null;
  const has = traits.map((trait) => ({ trait, has: trait.read(f ?? {}) }));
  const hits = has.filter((h) => h.has === 'yes').length;
  const total = traits.length;
  const line = total === 1
    ? (hits ? 'Has the one thing you look for' : 'Doesn’t have the one thing you look for — yet')
    : hits === total ? `Has ${total === 2 ? 'both' : `all ${total}`} things you look for`
    : hits === 0 ? `Has none of the ${total} things you look for — yet`
    : `Has ${hits} of the ${total} things you look for`;
  return { has, hits, total, line };
}

export interface LikeRow<R> { item: R; shared: Trait[] }

/**
 * "Companies like this": the other researched companies that share the most of this one's traits
 * (at least two), most shared first, then best fit. "Easy to buy" alone doesn't make two businesses alike,
 * so it counts only alongside two real business traits.
 */
export function companiesLike<R extends Scored & { id: string }>(selfId: string, self: TraitFacts | undefined, items: readonly R[], facts: (r: R) => TraitFacts | undefined, max = 3): LikeRow<R>[] {
  const mine = traitsHad(self);
  if (mine.length < 2) return [];
  return items
    .filter((it) => it.id !== selfId)
    .map((item) => { const f = facts(item); return { item, shared: f ? mine.filter((t) => t.read(f) === 'yes') : [] }; })
    .filter((r) => r.shared.filter((t) => t.id !== 'easyBuy').length >= 2)
    .sort((a, b) => b.shared.length - a.shared.length || b.item.fitScore - a.item.fitScore || b.item.createdAt.localeCompare(a.item.createdAt))
    .slice(0, max);
}

/** Which traits "Find more like this" searches by: this company's rarest (up to 3), so the list stays short. */
export function likeSearch(self: TraitFacts | undefined, counts: Record<TraitId, number>): TraitId[] {
  const mine = traitsHad(self).filter((t) => t.id !== 'easyBuy');
  const rare = [...mine].sort((a, b) => counts[a.id] - counts[b.id] || TRAITS.indexOf(a) - TRAITS.indexOf(b)).slice(0, 3);
  return cleanTraits(rare.map((t) => t.id));
}

/** "Long runway to grow, Hard to copy and 2 more". */
export function sharedLine(shared: readonly Trait[], show = 2): string {
  const names = shared.map((t) => t.label);
  if (names.length <= show + 1) return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${names.slice(0, show).join(', ')} and ${names.length - show} more`;
}

/** The course's three traits — where "Use what you learned" lands. */
export const COURSE_TRAITS: TraitId[] = TRAIT_PRESETS.find((p) => p.id === 'course')!.traits;
