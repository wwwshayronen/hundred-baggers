import { answers, type Chapter, type CheckStatus, type DigAngle, type DigQuestion, type Grade, type Report } from '@hb/shared';
import { digOptions, type DigOption } from './digQuestion.ts';
import { latestNumbersPeriod, prettyPeriod } from './freshness.ts';
import type { ListenPlace } from './listen.ts';
import { storyParts } from './storyParts.ts';

/**
 * "What the research already says" about each question you could ask Claude. Asking pauses new picks for days, and
 * most questions have a first answer in the report already — so that comes first. Only the research's own words and
 * grades: nothing is judged or rewritten here. Pure; the Deep dives tab renders it.
 */
export interface SoFar {
  /** The research's own words. Empty: the report doesn't cover this. */
  texts: string[];
  /**
   * What the research graded, and how. Always shown together: "Do the bosses have skin in the game? Strong" is not an
   * answer to "Can I trust them?", so the grade never stands next to the question you asked.
   */
  graded?: { what: string; grade: Grade; word?: string };
  /** Said before the words, e.g. how recent the numbers are. */
  note?: string;
  /** Where the rest of it is. */
  more?: { label: string; place: ListenPlace };
}

/**
 * `dive`: the newest deep dive on this question; then `soFar` is what it says instead of the first research.
 * `answered`: it has a short answer (older dives only have findings).
 */
export interface Ask extends DigOption { soFar: SoFar; dive?: { day: number; date: string; answered: boolean } }

const FROM_CHECK: Record<CheckStatus, { grade: Grade; word: string }> = {
  pass: { grade: 'good', word: 'Yes' }, unclear: { grade: 'ok', word: 'Unclear' }, fail: { grade: 'bad', word: 'No' },
};
const CUSTOMER_PARTS = ['Why customers pay', 'How it makes money'];

type Source = Pick<Report, 'story' | 'sections' | 'checklist' | 'bear' | 'chapters' | 'mustGoRight'>;

function fromSection(r: Source, id: 'owners' | 'price' | 'growth'): SoFar {
  const s = r.sections.find((x) => x.id === id);
  return s?.verdict
    ? { texts: [s.verdict], graded: { what: s.title, grade: s.grade }, more: { label: 'See the numbers', place: { tab: 'numbers', spot: `section-${id}` } } }
    : { texts: [] };
}

export function soFar(r: Source, angle: DigAngle): SoFar {
  switch (angle) {
    case 'management': return fromSection(r, 'owners');
    case 'valuation': return fromSection(r, 'price');
    case 'news': {
      const latest = latestNumbersPeriod(r);
      const through = latest && prettyPeriod(latest);
      return { ...fromSection(r, 'growth'), ...(through ? { note: `The numbers go up to ${through}.` } : {}) };
    }
    case 'moat': {
      const c = r.checklist.find((x) => x.key === 'moat');
      return c?.note
        ? { texts: [c.note], graded: { what: `${c.label}?`, ...FROM_CHECK[c.status] }, more: { label: 'See the checklist', place: { tab: 'story', spot: 'check-moat' } } }
        : { texts: [] };
    }
    case 'bear': return r.bear.length
      ? { texts: r.bear.slice(0, 2), more: { label: r.bear.length > 2 ? `See all ${r.bear.length} risks` : 'See the risks', place: { tab: 'risks', spot: 'bear' } } }
      : { texts: [] };
    case 'customers': {
      const parts = storyParts(r.story) ?? [];
      const part = CUSTOMER_PARTS.map((t) => parts.find((p) => p.title.toLowerCase().startsWith(t.toLowerCase()))).find(Boolean)
        ?? parts.find((p) => /\bpay\b/i.test(p.title));
      return part ? { texts: [part.lead], more: { label: 'Read the story', place: { tab: 'story', spot: 'story' } } } : { texts: [] };
    }
  }
}

/** Least settled first: weak, okay or unclear, then not judged, then strong. */
const RANK: Record<Grade, number> = { bad: 0, ok: 1, good: 3 };
const order = (a: Ask) => (a.soFar.graded ? RANK[a.soFar.graded.grade] : 2);

/**
 * The newest deep dive on a question. A dive that checked one goal reads the latest results too, but its answer
 * ("behind, but catching up") is about that goal: it never stands in for "What's new in the latest results?".
 */
function diveOn(chapters: Chapter[], q: DigQuestion): Chapter | undefined {
  return [...chapters].reverse().find((c) => answers(c, q) && (q !== 'news' || c.goal === undefined));
}

/** What a dive says, shortest first: its answer; older dives have none, so what it found (or its first paragraph). */
function fromDive(c: Chapter): SoFar {
  const texts = c.answer ? [c.answer] : c.findings.length ? c.findings.slice(0, 2) : [c.body.split(/\n\s*\n/)[0]!].filter((t) => t.trim());
  return { texts, more: { label: 'Read the whole deep dive', place: { tab: 'dives', spot: `day-${c.day}` } } };
}

/**
 * Every question about a company with what's known: the ones a deep dive looked at (newest dive first), the general
 * ones it hasn't (least settled first), then this company's own plan, which only a deep dive can check.
 */
export function askList(r: Source): { answered: Ask[]; common: Ask[]; plan: DigOption[] } {
  const options = digOptions(r.chapters, r.mustGoRight).filter((o) => o.group !== 'any');
  const answered: Ask[] = [];
  const open: DigOption[] = [];
  for (const o of options) {
    const c = diveOn(r.chapters, o.key as DigQuestion);
    if (c) answered.push({ ...o, soFar: fromDive(c), dive: { day: c.day, date: c.date, answered: !!c.answer } });
    else open.push(o);
  }
  const common = open.filter((o) => o.group === 'general').map((o) => ({ ...o, soFar: soFar(r, o.key as DigAngle) }));
  return {
    answered: answered.sort((a, b) => b.dive!.day - a.dive!.day),
    common: common.map((a, i) => ({ a, i })).sort((x, y) => order(x.a) - order(y.a) || x.i - y.i).map((x) => x.a),
    plan: open.filter((o) => o.group === 'company'),
  };
}
