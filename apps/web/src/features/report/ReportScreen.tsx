import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, useResource } from '../../api/index.ts';
import { href, navigate, type ReportTab } from '../../app/router.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { WhatTheyDo } from '../../ui/WhatTheyDo.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { spotlight, stickyTop, useSpotlight } from '../../ui/spotlight.ts';
import type { ListenPlace } from '../../lib/listen.ts';
import { PlainWordsProvider } from '../../ui/PlainWords.tsx';
import { DecisionBar } from '../decide/DecisionBar.tsx';
import { CopyOverviewButton } from './CopyOverviewButton.tsx';
import { DeepDivesTab } from './DeepDivesTab.tsx';
import { NumbersTab } from './NumbersTab.tsx';
import { ResearchTrust } from './ResearchTrust.tsx';
import { RisksTab } from './RisksTab.tsx';
import { StoryTab } from './StoryTab.tsx';
import { FitButton } from './FitSheet.tsx';
import { EngineSumLine } from './EngineSum.tsx';
import { YourFile } from './YourFile.tsx';
import { Listen } from '../listen/Listen.tsx';
import { SecondOpinions } from '../share/SecondOpinions.tsx';
import { TalkItOverButton } from '../share/TalkItOver.tsx';

type Tab = ReportTab;

function BackButton() {
  return <button className="icon-btn" onClick={() => history.length > 1 ? history.back() : navigate({ name: 'today' })} aria-label="Back"><Icon name="back" /></button>;
}

export function ReportScreen({ id, tab: initialTab, focus }: { id: string; tab?: Tab; focus?: string[] }) {
  const { data: report, error, reload } = useResource(`report:${id}`, () => api.report(id));
  const [tab, setTabOnly] = useState<Tab>(initialTab ?? 'story');
  // The address follows the part you're reading, so Back (say, from Compare) returns to that part and not to Story.
  const setTab = useCallback((t: Tab) => {
    setTabOnly(t);
    history.replaceState(history.state, '', href({ name: 'report', id, tab: t }));
  }, [id]);
  useSpotlight(focus, !!report);
  // "Show me" in the player and "See the numbers" on Deep dives: switch to the tab and point the place out.
  const [shown, setShown] = useState<{ place: ListenPlace; n: number } | null>(null);
  const show = useCallback((place: ListenPlace) => {
    if (place.tab) setTab(place.tab);
    setShown((s) => ({ place, n: (s?.n ?? 0) + 1 }));
  }, [setTab]);
  useEffect(() => (shown ? spotlight([shown.place.spot], { focus: false, delay: 60 }) : undefined), [shown]);

  const [engines, setEngines] = useState(0);
  const showEngines = () => { setTab('story'); setEngines((n) => n + 1); };
  useEffect(() => (engines ? spotlight(['engines'], { delay: 60 }) : undefined), [engines]);

  // The four parts stay at the top of the screen while you read. Tapping one starts it from its first line, wherever
  // you were in another. `start` marks where the bar sits in the page: once stuck, the bar itself can't say.
  const start = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [taps, setTaps] = useState(0);
  const pickTab = (t: Tab) => { setTab(t); setTaps((n) => n + 1); };
  useLayoutEffect(() => {
    if (!taps) return;
    if (!start.current || !bar.current) return;
    const top = start.current.getBoundingClientRect().top - stickyTop(bar.current);
    // Gliding past screens of a part you weren't reading would only confuse: glide down to the bar, jump back up to it.
    const glide = top > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: window.scrollY + top, behavior: glide ? 'smooth' : 'auto' });
  }, [taps]);
  const loaded = !!report;
  useEffect(() => {
    if (!loaded || !start.current || !bar.current || typeof IntersectionObserver !== 'function') return;
    const edge = stickyTop(bar.current) + 1;
    // Counted as in view from the edge all the way down, so a jump from above the bar to far below it is noticed too.
    const io = new IntersectionObserver(([e]) => setStuck(!!e && !e.isIntersecting && e.boundingClientRect.top < edge), { rootMargin: `-${edge}px 0px 1000000px 0px` });
    io.observe(start.current);
    return () => io.disconnect();
  }, [loaded]);

  // Only when there's nothing to show: a failed refresh keeps the research you're reading on screen.
  if (error && !report) return (
    <main className="screen">
      <header className="spread"><BackButton /></header>
      <LoadError what="this research" error={error} onRetry={reload} />
    </main>
  );
  if (!report) return <main className="screen"><div className="skeleton" style={{ height: 120 }} /><div className="skeleton" style={{ height: 320 }} /></main>;

  return (
    <PlainWordsProvider reportId={report.id} ticker={report.ticker}>
    <main className="screen">
      <header className="spread">
        <BackButton />
        <div className="row" style={{ gap: 8 }}>
          <TalkItOverButton report={report} />
          <CopyOverviewButton report={report} />
        </div>
      </header>

      <section className="row" style={{ gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }} data-spot="name">
          <div className="eyebrow">{report.exchange} · {report.sector}</div>
          <h1 className="title-xl">{report.ticker}</h1>
          <p className="muted">{report.name}</p>
        </div>
        <FitButton report={report} startOpen={!!focus?.includes('fit')} />
      </section>
      <WhatTheyDo text={report.whatTheyDo} spot="what-they-do" />
      <EngineSumLine report={report} onOpen={showEngines} />
      <p style={{ fontSize: 17, fontWeight: 500 }} data-spot="one-liner">{report.oneLiner}</p>
      <div className="report-tools">
        <Listen report={report} onShow={show} half />
        <ResearchTrust report={report} half />
      </div>

      <div ref={start} className="report-start" />
      <div ref={bar} className={`report-tabs${stuck ? ' stuck' : ''}`}><Segmented label="Report sections" value={tab} onChange={pickTab} options={[
        { value: 'story', label: 'Story' },
        { value: 'numbers', label: 'Numbers' },
        { value: 'risks', label: 'Risks' },
        { value: 'dives', label: report.chapters.length > 1 ? `Deep dives · ${report.chapters.length - 1}` : 'Deep dives' },
      ]} /></div>

      {tab === 'story' && <StoryTab report={report} openAll={shown?.place.spot === 'story' ? shown.n : 0} />}
      {tab === 'numbers' && <NumbersTab report={report} />}
      {tab === 'risks' && <RisksTab report={report} />}
      {tab === 'dives' && <DeepDivesTab report={report} onShow={show} />}

      <YourFile report={report} />

      <section className="card" id="your-call" data-spot="call">
        <h3 className="title-m" style={{ marginBottom: 12 }}>Your call</h3>
        <SecondOpinions report={report} />
        <DecisionBar report={report} />
        <a className="btn ghost block" style={{ marginTop: 10 }} href={href({ name: 'compare', a: report.id })}>
          <Icon name="swap" size={18} /> Compare with another stock
        </a>
      </section>
      <p className="faint" style={{ fontSize: 12 }}>Research written by Claude to help you think — not financial advice. Small companies can lose most of their value.</p>
    </main>
    </PlainWordsProvider>
  );
}
