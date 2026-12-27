import type { CheckStatus, DigAngle, Grade, Report } from '@hb/shared';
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

export interface Ask extends DigOption { soFar: SoFar }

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

/** The questions any company has, with what's known; then this company's own plan, which only a deep dive can check. */
export function askList(r: Source): { common: Ask[]; plan: DigOption[] } {
  const options = digOptions(r.chapters, r.mustGoRight);
  const common = options.filter((o) => o.group === 'general').map((o) => ({ ...o, soFar: soFar(r, o.key as DigAngle) }));
  return {
    common: common.map((a, i) => ({ a, i })).sort((x, y) => order(x.a) - order(y.a) || x.i - y.i).map((x) => x.a),
    plan: options.filter((o) => o.group === 'company'),
  };
}
