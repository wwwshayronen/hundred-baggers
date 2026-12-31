import { api, resetCache, useDemo } from '../api/index.ts';
import { startCourseSync } from '../lib/courseSync.ts';
import { startPlanSync } from '../lib/planSync.ts';
import { startPracticeSync } from '../lib/practiceSync.ts';
import { startWordsSync } from '../lib/wordsSync.ts';
import { startLookForSync } from '../lib/lookForSync.ts';
import { devicePlanStore } from '../features/plan/planStore.ts';
import { useEffect } from 'react';
import { SignInScreen } from '../features/auth/SignInScreen.tsx';
import { useAuth } from '../firebase/auth.ts';
import { ensureUserDoc } from '../api/firestoreApi.ts';
import { TodayScreen } from '../features/today/TodayScreen.tsx';
import { useOnline } from '../lib/online.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { LoadError } from '../ui/LoadError.tsx';
import { ToastProvider } from '../ui/Toast.tsx';
import { InstallBanner } from '../ui/InstallBanner.tsx';
import { IntroTour } from '../features/intro/IntroTour.tsx';
import { useIntroOpen } from '../lib/intro.ts';
import { lazyScreen, warmScreens } from './lazyScreen.tsx';
import { href, parse, useRoute, type Route } from './router.ts';

// Today is part of the app itself; every other screen is a file of its own.
const CompareScreen = lazyScreen(() => import('../features/compare/CompareScreen.tsx').then((m) => m.CompareScreen));
const LessonScreen = lazyScreen(() => import('../features/learn/LessonScreen.tsx').then((m) => m.LessonScreen));
const LearnScreen = lazyScreen(() => import('../features/learn/LearnScreen.tsx').then((m) => m.LearnScreen));
const WordsPracticeScreen = lazyScreen(() => import('../features/learn/WordsPracticeScreen.tsx').then((m) => m.WordsPracticeScreen));
const PracticeScreen = lazyScreen(() => import('../features/learn/PracticeScreen.tsx').then((m) => m.PracticeScreen));
const HistoryScreen = lazyScreen(() => import('../features/history/HistoryScreen.tsx').then((m) => m.HistoryScreen));
const PortfolioScreen = lazyScreen(() => import('../features/portfolio/PortfolioScreen.tsx').then((m) => m.PortfolioScreen));
const PlanScreen = lazyScreen(() => import('../features/plan/PlanScreen.tsx').then((m) => m.PlanScreen));
const SellCheckScreen = lazyScreen(() => import('../features/portfolio/SellCheckScreen.tsx').then((m) => m.SellCheckScreen));
const ReportScreen = lazyScreen(() => import('../features/report/ReportScreen.tsx').then((m) => m.ReportScreen));
const SetupScreen = lazyScreen(() => import('../features/setup/SetupScreen.tsx').then((m) => m.SetupScreen));
const SimulateScreen = lazyScreen(() => import('../features/simulate/SimulateScreen.tsx').then((m) => m.SimulateScreen));
const TipScreen = lazyScreen(() => import('../features/tip/TipScreen.tsx').then((m) => m.TipScreen));
const TipsScreen = lazyScreen(() => import('../features/tip/TipsScreen.tsx').then((m) => m.TipsScreen));
const LookBackScreen = lazyScreen(() => import('../features/lookback/LookBackScreen.tsx').then((m) => m.LookBackScreen));
const UndecidedScreen = lazyScreen(() => import('../features/undecided/UndecidedScreen.tsx').then((m) => m.UndecidedScreen));
const CheckupScreen = lazyScreen(() => import('../features/portfolio/CheckupScreen.tsx').then((m) => m.CheckupScreen));
const FindScreen = lazyScreen(() => import('../features/find/FindScreen.tsx').then((m) => m.FindScreen));

const CODE: Partial<Record<Route['name'], { fetchCode: () => Promise<unknown> }>> = {
  report: ReportScreen, compare: CompareScreen, portfolio: PortfolioScreen, simulate: SimulateScreen, history: HistoryScreen,
  setup: SetupScreen, lesson: LessonScreen, practice: PracticeScreen, sell: SellCheckScreen, plan: PlanScreen, tip: TipScreen,
  tips: TipsScreen, lookback: LookBackScreen, checkup: CheckupScreen, undecided: UndecidedScreen, words: WordsPracticeScreen, find: FindScreen, learn: LearnScreen,
};

/** The screen this link opens: ask for its code right away, not after sign-in is settled. */
export const fetchFirstScreen = () => void CODE[parse(location.hash).name]?.fetchCode().catch(() => undefined);

const TABS: { route: Route; label: string; icon: IconName }[] = [
  { route: { name: 'today' }, label: 'Today', icon: 'today' },
  { route: { name: 'portfolio' }, label: 'My 10', icon: 'portfolio' },
  { route: { name: 'simulate' }, label: 'Simulate', icon: 'simulate' },
  { route: { name: 'history' }, label: 'History', icon: 'history' },
  { route: { name: 'setup' }, label: 'Setup', icon: 'setup' },
];

/** Screens that take the whole page for one job (no tab bar). */
const FULL_SCREEN = new Set<Route['name']>(['lesson', 'practice', 'sell', 'plan', 'tip', 'tips', 'lookback', 'checkup', 'words', 'find', 'undecided']);

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'today': return <TodayScreen />;
    case 'report': return <ReportScreen id={route.id} tab={route.tab} focus={route.focus} key={`${route.id}/${route.tab ?? ''}/${route.focus?.join() ?? ''}`} />;
    case 'compare': return <CompareScreen a={route.a} b={route.b} key={`${route.a}/${route.b ?? ''}`} />;
    case 'portfolio': return <PortfolioScreen slot={route.slot} check={route.check} key={`${route.slot ?? ''}${route.check ? '-check' : ''}`} />;
    case 'simulate': return <SimulateScreen focus={route.focus} key={route.focus?.join() ?? ''} />;
    case 'history': return <HistoryScreen />;
    case 'setup': return <SetupScreen section={route.section} />;
    case 'lesson': return <LessonScreen id={route.id} key={route.id} />;
    case 'practice': return <PracticeScreen lead={route.lead} key={route.lead ?? ''} />;
    case 'sell': return <SellCheckScreen slot={route.slot} key={route.slot} />;
    case 'plan': return <PlanScreen step={route.step} />;
    case 'tip': return <TipScreen q={route.q} key={route.q ?? ''} />;
    case 'tips': return <TipsScreen tipKey={route.key} key={route.key ?? ''} />;
    case 'lookback': return <LookBackScreen />;
    case 'checkup': return <CheckupScreen />;
    case 'undecided': return <UndecidedScreen />;
    case 'words': return <WordsPracticeScreen />;
    case 'find': return <FindScreen traits={route.traits} key={route.traits?.join() ?? ''} />;
    case 'learn': return <LearnScreen term={route.term} key={route.term ?? ''} />;
  }
}

export function App() {
  const route = useRoute();
  const demo = useDemo();
  const auth = useAuth();
  const online = useOnline();
  const introOpen = useIntroOpen();
  const uid = auth.status === 'signed-in' ? auth.user.uid : null;
  useEffect(() => {
    resetCache();
    if (uid) ensureUserDoc(uid).catch(() => undefined); // offline: the next start does it
  }, [uid]);
  // The other screens' code, once this one has had time to load what it shows.
  useEffect(() => {
    const t = setTimeout(() => void warmScreens(), 1500);
    return () => clearTimeout(t);
  }, []);
  // Course progress follows the account across devices (not in demo mode).
  useEffect(() => (uid && !demo ? startCourseSync(api, uid) : undefined), [uid, demo]);
  // So does the money plan (the demo keeps its own on the device).
  useEffect(() => (uid && !demo ? startPlanSync(api, uid, devicePlanStore) : undefined), [uid, demo]);
  useEffect(() => (uid && !demo ? startPracticeSync(api, uid) : undefined), [uid, demo]);
  useEffect(() => (uid && !demo ? startWordsSync(api, uid) : undefined), [uid, demo]);
  useEffect(() => (uid && !demo ? startLookForSync(api, uid) : undefined), [uid, demo]);
  return (
    <ToastProvider>
      <div className={`app${demo ? ' is-demo' : ''}${online ? '' : ' is-offline'}`}>
        {demo && online && <a href={href({ name: 'setup', section: 'demo' })} className="chip ok demo-pill">Demo data</a>}
        <div role="status">
          {!online && <span className="chip demo-pill offline-pill">{demo ? 'Demo data · you’re offline' : 'You’re offline · showing what’s saved here'}</span>}
        </div>
        {!demo && auth.status === 'loading' ? (
          <main className="screen"><div className="skeleton" style={{ height: 60 }} /><div className="skeleton" style={{ height: 420 }} /></main>
        ) : !demo && auth.status === 'unreachable' ? (
          <main className="screen">
            <h1 className="title-xl">100 Baggers Daily</h1>
            <LoadError what="the app" error={auth.error} onRetry={auth.retry} safe="Your account is safe" />
          </main>
        ) : !demo && auth.status !== 'signed-in' ? (
          <SignInScreen unavailable={auth.status === 'unavailable'} problem={auth.status === 'signed-out' ? auth.problem : undefined} route={route} />
        ) : (
          <Screen route={route} />
        )}
        {(demo || auth.status === 'signed-in') && introOpen && <IntroTour />}
        {!introOpen && <InstallBanner aboveTabs={(demo || auth.status === 'signed-in') && !FULL_SCREEN.has(route.name)} />}
        {(demo || auth.status === 'signed-in') && !FULL_SCREEN.has(route.name) && <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => (
            <a key={t.label} href={href(t.route)} aria-current={route.name === t.route.name ? 'page' : undefined}>
              <Icon name={t.icon} size={21} />
              {t.label}
            </a>
          ))}
        </nav>}
      </div>
    </ToastProvider>
  );
}
