import { useEffect, useMemo, useState } from 'react';
import { goBack } from '../../app/router.ts';
import { findLearnWord, LEARN_SECTIONS, lookUp, RESEARCH_WORDS, WORD_COUNT, type LookUpWord } from '../../lib/learn.ts';
import { Icon } from '../../ui/Icon.tsx';
import { CourseCard } from './CourseCard.tsx';
import { PracticeCard } from './PracticeCard.tsx';
import { YourRulesCard } from '../lookback/YourRulesCard.tsx';
import { WordsCard } from './WordsCard.tsx';

const leave = () => goBack({ name: 'today' });

const GUIDE = [
  ...LEARN_SECTIONS,
  {
    id: 'research',
    title: 'Words in the research',
    intro: 'Money words Claude’s research uses. In a report they have a dotted underline: tap one to read it right there.',
    terms: RESEARCH_WORDS,
  },
];

/** Look up a word first, then the course, practice, your notes and your words, and every word the app explains. */
export function LearnScreen({ term }: { term?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<string>>(() => new Set(findLearnWord(term) ? [term!] : []));
  const found = useMemo(() => lookUp(q), [q]);
  const looking = q.trim() !== '';

  // Arriving from an ⓘ link (#/learn/roic): bring that word into view.
  // #/learn/your-rules (from "All notes" at a decision): bring your notes into view once they've loaded.
  // #/learn/your-words: your looked-up money words. A word link while already on Learn opens that word too.
  useEffect(() => {
    if (findLearnWord(term)) setOpen((prev) => (prev.has(term!) ? prev : new Set(prev).add(term!)));
    const id = findLearnWord(term) ? `term-${term}` : term === 'your-rules' || term === 'your-words' ? term : null;
    if (!id) return;
    setQ(''); // a word link while you're looking something up: the list it points into is back
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tries = 0;
    const go = () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      else if (tries++ < 20) setTimeout(go, 100);
    };
    requestAnimationFrame(go);
  }, [term]);

  const toggle = (id: string) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <main className="screen">
      <header className="spread">
        <button className="icon-btn" onClick={leave} aria-label="Back"><Icon name="back" /></button>
      </header>
      <h1 className="title-xl">Learn</h1>

      <form className="field" role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
        <label htmlFor="learn-search">What does a word mean?</label>
        <span className="learn-search">
          <Icon name="search" size={18} />
          <input id="learn-search" className="input" type="search" enterKeyHint="search" autoComplete="off"
            placeholder="Try “backlog” or “P/E”" value={q} onChange={(e) => setQ(e.target.value)} />
        </span>
      </form>

      {looking ? <Found q={q.trim()} {...found} open={open} toggle={toggle} /> : (
        <>
          <CourseCard />
          <PracticeCard />
          <YourRulesCard />
          <WordsCard />

          <div style={{ marginTop: 8 }}>
            <h2 className="title-l">Investing words</h2>
            <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>
              {WORD_COUNT} words, explained. Tap a word to open it.
            </p>
          </div>

          {GUIDE.map((s) => (
            <section key={s.id} className="stack" style={{ gap: 10 }} aria-labelledby={`learn-${s.id}`}>
              <div>
                <h2 id={`learn-${s.id}`} className="title-m">{s.title}</h2>
                <p className="muted" style={{ fontSize: 13 }}>{s.intro}</p>
              </div>
              <TermList terms={s.terms} open={open} toggle={toggle} />
            </section>
          ))}
        </>
      )}

      <p className="faint" style={{ fontSize: 12 }}>
        Rules of thumb, not guarantees. Every company is different — read the research behind each number.
      </p>
    </main>
  );
}

/** What you looked up: the closest word already open to read, the rest one tap away. */
function Found({ q, named, mentioned, open, toggle }: { q: string; named: LookUpWord[]; mentioned: LookUpWord[]; open: Set<string>; toggle: (id: string) => void }) {
  const [best, ...more] = named;
  const n = named.length + mentioned.length;
  return (
    <>
      <p className="sr-only" role="status">{best ? `${best.title}: ${best.what}` : n ? `No word called “${q}”. ${n} explained with it.` : `“${q}” isn’t explained here yet.`}</p>
      {best && (
        <section className="card learn-best" aria-labelledby="learn-best">
          <h2 id="learn-best" className="title-l">{best.title}</h2>
          {differs(best) && <p className="faint" style={{ fontSize: 12, marginTop: 2 }}>Pros call it: {best.pro}</p>}
          <Meaning t={best} />
        </section>
      )}
      {more.length > 0 && (
        <section className="stack" style={{ gap: 10 }} aria-labelledby="learn-more">
          <h2 id="learn-more" className="title-m">Close to it</h2>
          <TermList terms={more} open={open} toggle={toggle} />
        </section>
      )}
      {mentioned.length > 0 && (
        <section className="stack" style={{ gap: 10 }} aria-labelledby="learn-mentions">
          <h2 id="learn-mentions" className="title-m">{best ? `Also explained with “${q}”` : `No word called “${q}”, but it helps explain these`}</h2>
          <TermList terms={mentioned} open={open} toggle={toggle} />
        </section>
      )}
      {n === 0 && (
        <section className="card">
          <h2 className="title-m">“{q}” isn’t explained here yet</h2>
          <p className="muted" style={{ marginTop: 4, fontSize: 14 }}>Check the spelling, or try just the main word. Company names are in History, not here.</p>
        </section>
      )}
    </>
  );
}

const differs = (t: LookUpWord) => !!t.pro && t.pro.toLowerCase() !== t.title.toLowerCase();

function TermList({ terms, open, toggle }: { terms: LookUpWord[]; open: Set<string>; toggle: (id: string) => void }) {
  return (
    <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
      <div className="list">
        {terms.map((t) => <Term key={t.id} t={t} open={open.has(t.id)} onToggle={() => toggle(t.id)} />)}
      </div>
    </div>
  );
}

function Meaning({ t, id }: { t: LookUpWord; id?: string }) {
  return (
    <div id={id} className="learn-body stack" style={{ gap: 12 }}>
      <div><div className="label-s">What it means</div><p className="body">{t.what}</p></div>
      {t.good && <div><div className="label-s">What good looks like</div><p className="body">{t.good}</p></div>}
      {t.why && <div><div className="label-s">Why it matters for a 100-bagger</div><p className="body">{t.why}</p></div>}
    </div>
  );
}

function Term({ t, open, onToggle }: { t: LookUpWord; open: boolean; onToggle: () => void }) {
  const panel = `term-panel-${t.id}`;
  return (
    <div id={`term-${t.id}`} className="learn-term">
      <button className="learn-head" aria-expanded={open} aria-controls={panel} onClick={onToggle}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{t.title}</b>
          {differs(t) && <span className="faint" style={{ display: 'block', fontSize: 12 }}>Pros call it: {t.pro}</span>}
        </span>
        <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
      </button>
      {open && <Meaning t={t} id={panel} />}
    </div>
  );
}
