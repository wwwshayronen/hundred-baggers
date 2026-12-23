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
import { CompareScreen } from '../features/compare/CompareScreen.tsx';
import { LessonScreen } from '../features/learn/LessonScreen.tsx';
import { LearnScreen } from '../features/learn/LearnScreen.tsx';
import { WordsPracticeScreen } from '../features/learn/WordsPracticeScreen.tsx';
import { PracticeScreen } from '../features/learn/PracticeScreen.tsx';
import { HistoryScreen } from '../features/history/HistoryScreen.tsx';
import { PortfolioScreen } from '../features/portfolio/PortfolioScreen.tsx';
import { PlanScreen } from '../features/plan/PlanScreen.tsx';
import { SellCheckScreen } from '../features/portfolio/SellCheckScreen.tsx';
import { ReportScreen } from '../features/report/ReportScreen.tsx';
import { SetupScreen } from '../features/setup/SetupScreen.tsx';
import { SimulateScreen } from '../features/simulate/SimulateScreen.tsx';
import { TodayScreen } from '../features/today/TodayScreen.tsx';
import { TipScreen } from '../features/tip/TipScreen.tsx';
import { TipsScreen } from '../features/tip/TipsScreen.tsx';
import { LookBackScreen } from '../features/lookback/LookBackScreen.tsx';
import { UndecidedScreen, forgetWalk } from '../features/undecided/UndecidedScreen.tsx';
import { FindScreen } from '../features/find/FindScreen.tsx';
import { useOnline } from '../lib/online.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { LoadError } from '../ui/LoadError.tsx';
import { ToastProvider } from '../ui/Toast.tsx';
import { InstallBanner } from '../ui/InstallBanner.tsx';
import { IntroTour } from '../features/intro/IntroTour.tsx';
import { useIntroOpen } from '../lib/intro.ts';
import { href, useRoute, type Route } from './router.ts';

const TABS: { route: Route; label: string; icon: IconName }[] = [
  { route: { name: 'today' }, label: 'Today', icon: 'today' },
  { route: { name: 'portfolio' }, label: 'My 10', icon: 'portfolio' },
  { route: { name: 'simulate' }, label: 'Simulate', icon: 'simulate' },
  { route: { name: 'history' }, label: 'History', icon: 'history' },
  { route: { name: 'setup' }, label: 'Setup', icon: 'setup' },
];

/** Screens that take the whole page for one job (no tab bar). */
const FULL_SCREEN = new Set<Route['name']>(['lesson', 'practice', 'sell', 'plan', 'tip', 'tips', 'lookback', 'words', 'find', 'undecided']);

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'today': return <TodayScreen />;
    case 'report': return <ReportScreen id={route.id} tab={route.tab} focus={route.focus} key={`${route.id}/${route.tab ?? ''}/${route.focus?.join() ?? ''}`} />;
    case 'compare': return <CompareScreen a={route.a} b={route.b} key={`${route.a}/${route.b ?? ''}`} />;
    case 'portfolio': return <PortfolioScreen slot={route.slot} key={route.slot ?? ''} />;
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
    forgetWalk();
    if (uid) ensureUserDoc(uid).catch(() => undefined); // offline: the next start does it
  }, [uid]);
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
        {demo && online && <a href={href({ name: 'setup' })} className="chip ok demo-pill">Demo data</a>}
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
          <SignInScreen unavailable={auth.status === 'unavailable'} />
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
