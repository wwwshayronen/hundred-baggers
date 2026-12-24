import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Report } from '@hb/shared';
import { api, useResource } from '../../api/index.ts';
import { href, navigate, type ReportTab } from '../../app/router.ts';
import { buildOverview } from '../../lib/overview.ts';
import { Icon } from '../../ui/Icon.tsx';
import { LoadError } from '../../ui/LoadError.tsx';
import { WhatTheyDo } from '../../ui/WhatTheyDo.tsx';
import { Segmented } from '../../ui/Segmented.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { spotlight, useSpotlight } from '../../ui/spotlight.ts';
import type { ListenPlace } from '../../lib/listen.ts';
import { PlainWordsProvider } from '../../ui/PlainWords.tsx';
import { DecisionBar } from '../decide/DecisionBar.tsx';
import { DeepDivesTab } from './DeepDivesTab.tsx';
import { NumbersTab } from './NumbersTab.tsx';
import { ResearchTrust } from './ResearchTrust.tsx';
import { RisksTab } from './RisksTab.tsx';
import { StoryTab } from './StoryTab.tsx';
import { FitButton } from './FitSheet.tsx';
import { YourFile } from './YourFile.tsx';
import { Listen } from '../listen/Listen.tsx';
import { SecondOpinions } from '../share/SecondOpinions.tsx';
import { TalkItOverButton } from '../share/TalkItOver.tsx';

type Tab = ReportTab;

export function CopyOverviewButton({ report, label = false }: { report: Report; label?: boolean }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildOverview(report));
      toast('Overview copied — paste it into any AI agent');
    } catch {
      toast('Copy failed — your browser blocked the clipboard');
    }
  };
  return label
    ? <button className="btn small" onClick={copy}><Icon name="copy" size={16} /> Copy overview</button>
    : <button className="icon-btn" onClick={copy} aria-label="Copy overview for another AI agent"><Icon name="copy" size={18} /></button>;
}

function BackButton() {
  return <button className="icon-btn" onClick={() => history.length > 1 ? history.back() : navigate({ name: 'today' })} aria-label="Back"><Icon name="back" /></button>;
}

export function ReportScreen({ id, tab: initialTab, focus }: { id: string; tab?: Tab; focus?: string[] }) {
  const { data: report, error, reload } = useResource(`report:${id}`, () => api.report(id));
  const [tab, setTab] = useState<Tab>(initialTab ?? 'story');
  useSpotlight(focus, !!report);
  // "Show me" in the player: switch to the line's tab and point it out — the voice keeps reading.
  const [shown, setShown] = useState<{ place: ListenPlace; n: number } | null>(null);
  const show = useCallback((place: ListenPlace) => {
    if (place.tab) setTab(place.tab);
    setShown((s) => ({ place, n: (s?.n ?? 0) + 1 }));
  }, []);
  useEffect(() => (shown ? spotlight([shown.place.spot], { focus: false, delay: 60 }) : undefined), [shown]);

  // Tapping a tab brings its content up: the tabs sit low on a phone, so its first lines would stay below the screen.
  const tabs = useRef<HTMLDivElement>(null);
  const [taps, setTaps] = useState(0);
  const pickTab = (t: Tab) => { setTab(t); setTaps((n) => n + 1); };
  useLayoutEffect(() => {
    if (!taps) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    tabs.current?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }, [taps]);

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
      <p style={{ fontSize: 17, fontWeight: 500 }} data-spot="one-liner">{report.oneLiner}</p>
      <Listen report={report} onShow={show} />
      <ResearchTrust report={report} />

      <div ref={tabs} className="report-tabs"><Segmented label="Report sections" value={tab} onChange={pickTab} options={[
        { value: 'story', label: 'Story' },
        { value: 'numbers', label: 'Numbers' },
        { value: 'risks', label: 'Risks' },
        { value: 'dives', label: report.chapters.length > 1 ? `Deep dives · ${report.chapters.length - 1}` : 'Deep dives' },
      ]} /></div>

      {tab === 'story' && <StoryTab report={report} />}
      {tab === 'numbers' && <NumbersTab report={report} />}
      {tab === 'risks' && <RisksTab report={report} />}
      {tab === 'dives' && <DeepDivesTab report={report} />}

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
