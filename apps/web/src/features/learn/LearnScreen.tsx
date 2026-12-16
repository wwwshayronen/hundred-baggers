import { useEffect, useMemo, useState } from 'react';
import { navigate } from '../../app/router.ts';
import { ALL_TERMS, findTerm, searchLearn, type LearnTerm } from '../../lib/learn.ts';
import { Icon } from '../../ui/Icon.tsx';
import { CourseCard } from './CourseCard.tsx';
import { PracticeCard } from './PracticeCard.tsx';
import { YourRulesCard } from '../lookback/YourRulesCard.tsx';
import { WordsCard } from './WordsCard.tsx';

const goBack = () => (history.length > 1 ? history.back() : navigate({ name: 'setup' }));

/** "Investing words": every idea and number the app uses, in plain words, searchable. */
export function LearnScreen({ term }: { term?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<string>>(() => new Set(findTerm(term) ? [term!] : []));
  const sections = useMemo(() => searchLearn(q), [q]);
  const shown = sections.reduce((n, s) => n + s.terms.length, 0);

  // Arriving from an ⓘ link (#/learn/roic): bring that word into view.
  // #/learn/your-rules (from "All notes" at a decision): bring your notes into view once they've loaded.
  // #/learn/your-words: your looked-up money words. A word link while already on Learn opens that word too.
  useEffect(() => {
    if (findTerm(term)) setOpen((prev) => (prev.has(term!) ? prev : new Set(prev).add(term!)));
    const id = findTerm(term) ? `term-${term}` : term === 'your-rules' || term === 'your-words' ? term : null;
    if (!id) return;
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
        <button className="icon-btn" onClick={goBack} aria-label="Back"><Icon name="back" /></button>
      </header>
      <div>
        <div className="eyebrow">Plain language, no jargon</div>
        <h1 className="title-xl">Learn</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          A short course on the 100-bagger way, practice on real research, and every investing word it uses.
        </p>
      </div>

      <CourseCard />
      <PracticeCard />
      <YourRulesCard />
      <WordsCard />

      <div style={{ marginTop: 8 }}>
        <h2 className="title-l">Investing words</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>
          {ALL_TERMS.length} words, explained. Tap a word to open it.
        </p>
      </div>

      <div className="field" style={{ position: 'relative' }}>
        <label htmlFor="learn-search" className="sr-only">Search investing words</label>
        <span style={{ position: 'absolute', left: 14, top: 14, color: 'var(--faint)' }}><Icon name="search" size={18} /></span>
        <input id="learn-search" className="input" type="search" style={{ paddingLeft: 42 }}
          placeholder="Search, e.g. “debt” or “P/E”" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {q.trim() && (
        <p className="muted" role="status" style={{ fontSize: 13, marginTop: -6 }}>
          {shown === 0 ? 'No words match that yet — try a shorter word.' : `${shown} word${shown === 1 ? '' : 's'} found`}
        </p>
      )}

      {sections.map((s) => (
        <section key={s.id} className="stack" style={{ gap: 10 }} aria-labelledby={`learn-${s.id}`}>
          <div>
            <h2 id={`learn-${s.id}`} className="title-m">{s.title}</h2>
            <p className="muted" style={{ fontSize: 13 }}>{s.intro}</p>
          </div>
          <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
            <div className="list">
              {s.terms.map((t) => (
                <Term key={t.id} t={t} open={open.has(t.id)} onToggle={() => toggle(t.id)} />
              ))}
            </div>
          </div>
        </section>
      ))}

      <p className="faint" style={{ fontSize: 12 }}>
        Rules of thumb, not guarantees. Every company is different — read the research behind each number.
      </p>
    </main>
  );
}

function Term({ t, open, onToggle }: { t: LearnTerm; open: boolean; onToggle: () => void }) {
  const panel = `term-panel-${t.id}`;
  return (
    <div id={`term-${t.id}`} className="learn-term">
      <button className="learn-head" aria-expanded={open} aria-controls={panel} onClick={onToggle}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{t.title}</b>
          {t.pro && t.pro.toLowerCase() !== t.title.toLowerCase() && <span className="faint" style={{ display: 'block', fontSize: 12 }}>Pros call it: {t.pro}</span>}
        </span>
        <span className="learn-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
      </button>
      {open && (
        <div id={panel} className="learn-body stack" style={{ gap: 12 }}>
          <div><div className="label-s">What it means</div><p className="body">{t.what}</p></div>
          {t.good && <div><div className="label-s">What good looks like</div><p className="body">{t.good}</p></div>}
          <div><div className="label-s">Why it matters for a 100-bagger</div><p className="body">{t.why}</p></div>
        </div>
      )}
    </div>
  );
}
