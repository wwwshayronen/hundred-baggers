/** Routes of the hash router (#/today, #/report/:id …). Pure: no window access, so it can be tested. */
import { cleanTraits, type TraitId } from '../lib/findTraits.ts';

export type ReportTab = 'story' | 'numbers' | 'risks' | 'dives';
export const REPORT_TABS: readonly ReportTab[] = ['story', 'numbers', 'risks', 'dives'];

export type Route =
  | { name: 'today' }
  /** `tab` opens a section; `focus` lists things to point out on it (metric keys or "engines"), comma-separated in the URL. */
  | { name: 'report'; id: string; tab?: ReportTab; focus?: string[] }
  | { name: 'compare'; a: string; b?: string }
  /** `slot` opens that holding's sheet; `check` goes straight to its story check-up. */
  | { name: 'portfolio'; slot?: number; check?: true }
  | { name: 'simulate'; focus?: string[] }
  | { name: 'history' }
  | { name: 'setup'; section?: 'notify' | 'demo' }
  | { name: 'learn'; term?: string }
  | { name: 'lesson'; id: string }
  /** "Practice with real research": a round of quick questions from your reports; `lead` opens with that report (Today's pick). */
  | { name: 'practice'; lead?: string }
  /** "Thinking of selling?" for the holding in this slot of My 10. */
  | { name: 'sell'; slot: number }
  /** "Your money plan": are you ready, how much for your 10, your own rules. `step: 'ready'` reopens the questions. */
  | { name: 'plan'; step?: 'ready' }
  /** "Heard about a stock?" — check a tip before you trust it; `q` is the company you typed (e.g. from a History search). */
  | { name: 'tip'; q?: string }
  /** "Your tips": the companies you asked Claude to look into; `key` opens one answer. */
  | { name: 'tips'; key?: string }
  /** "Look back on your calls": your month-old buys, waits, passes and sells, looked at again. */
  | { name: 'lookback' }
  /** The check-up of your 10: stock by stock, everything each one needs in one go. */
  | { name: 'checkup' }
  /** "Do you remember?": a short round on the money words you looked up in the research. */
  | { name: 'words' }
  /** Earlier picks still waiting on your call, one after another. */
  | { name: 'undecided' }
  /** "Find by what matters to you": the companies with the traits you picked (#/find/runway,highRoic). */
  | { name: 'find'; traits?: TraitId[] };

const dec = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
const list = (s: string | undefined) => {
  const items = (s ? dec(s) : '').split(',').map((x) => x.trim()).filter(Boolean);
  return items.length ? items : undefined;
};
const isTab = (s: string | undefined): s is ReportTab => !!s && (REPORT_TABS as readonly string[]).includes(s);

export function parse(hash: string): Route {
  const [, name = 'today', id, id2, id3] = hash.replace(/^#/, '').split('/');
  switch (name) {
    case 'report': {
      if (!id) return { name: 'today' };
      const r: Route = { name: 'report', id: dec(id) };
      if (isTab(id2)) {
        r.tab = id2;
        const focus = list(id3);
        if (focus) r.focus = focus;
      }
      return r;
    }
    case 'compare': return id ? { name: 'compare', a: dec(id), b: id2 ? dec(id2) : undefined } : { name: 'history' };
    case 'lesson': return id ? { name: 'lesson', id: dec(id) } : { name: 'learn' };
    case 'sell': { const slot = Number(id); return Number.isInteger(slot) && slot > 0 ? { name: 'sell', slot } : { name: 'portfolio' }; }
    case 'learn': return id ? { name: 'learn', term: dec(id) } : { name: 'learn' };
    case 'simulate': { const focus = list(id); return focus ? { name: 'simulate', focus } : { name: 'simulate' }; }
    case 'plan': return id === 'ready' ? { name: 'plan', step: 'ready' } : { name: 'plan' };
    case 'practice': return id ? { name: 'practice', lead: dec(id) } : { name: 'practice' };
    case 'tip': return id ? { name: 'tip', q: dec(id) } : { name: 'tip' };
    case 'tips': return id ? { name: 'tips', key: dec(id) } : { name: 'tips' };
    case 'portfolio': { const slot = Number(id); return Number.isInteger(slot) && slot > 0 ? { name: 'portfolio', slot, ...(id2 === 'check' ? { check: true as const } : {}) } : { name: 'portfolio' }; }
    case 'find': { const traits = cleanTraits(list(id) ?? []); return traits.length ? { name: 'find', traits } : { name: 'find' }; }
    case 'lookback':
    case 'checkup':
    case 'words':
    case 'undecided':
    case 'history':
      return { name };
    case 'setup': return id === 'notify' || id === 'demo' ? { name: 'setup', section: id } : { name: 'setup' };
    default: return { name: 'today' };
  }
}

const focusPart = (f?: string[]) => (f?.length ? `/${f.map(encodeURIComponent).join(',')}` : '');

export function href(r: Route): string {
  if (r.name === 'report') {
    return `#/report/${encodeURIComponent(r.id)}${r.tab ? `/${r.tab}${focusPart(r.focus)}` : ''}`;
  }
  if (r.name === 'compare') return `#/compare/${encodeURIComponent(r.a)}${r.b ? `/${encodeURIComponent(r.b)}` : ''}`;
  if (r.name === 'lesson') return `#/lesson/${encodeURIComponent(r.id)}`;
  if (r.name === 'sell') return `#/sell/${r.slot}`;
  if (r.name === 'learn') return `#/learn${r.term ? `/${encodeURIComponent(r.term)}` : ''}`;
  if (r.name === 'simulate') return `#/simulate${focusPart(r.focus)}`;
  if (r.name === 'setup' && r.section) return `#/setup/${r.section}`;
  if (r.name === 'plan' && r.step) return `#/plan/${r.step}`;
  if (r.name === 'practice' && r.lead) return `#/practice/${encodeURIComponent(r.lead)}`;
  if (r.name === 'tip' && r.q) return `#/tip/${encodeURIComponent(r.q)}`;
  if (r.name === 'portfolio' && r.slot) return `#/portfolio/${r.slot}${r.check ? '/check' : ''}`;
  if (r.name === 'find' && r.traits?.length) return `#/find/${r.traits.join(',')}`;
  if (r.name === 'tips' && r.key) return `#/tips/${encodeURIComponent(r.key)}`;
  return `#/${r.name}`;
}
