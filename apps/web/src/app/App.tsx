import { useDemo, useNeedsToken } from '../api/index.ts';
import { HistoryScreen } from '../features/history/HistoryScreen.tsx';
import { PortfolioScreen } from '../features/portfolio/PortfolioScreen.tsx';
import { ReportScreen } from '../features/report/ReportScreen.tsx';
import { SetupScreen } from '../features/setup/SetupScreen.tsx';
import { SimulateScreen } from '../features/simulate/SimulateScreen.tsx';
import { TodayScreen } from '../features/today/TodayScreen.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { ToastProvider } from '../ui/Toast.tsx';
import { href, useRoute, type Route } from './router.ts';

const TABS: { route: Route; label: string; icon: IconName }[] = [
  { route: { name: 'today' }, label: 'Today', icon: 'today' },
  { route: { name: 'portfolio' }, label: 'My 10', icon: 'portfolio' },
  { route: { name: 'simulate' }, label: 'Simulate', icon: 'simulate' },
  { route: { name: 'history' }, label: 'History', icon: 'history' },
  { route: { name: 'setup' }, label: 'Setup', icon: 'setup' },
];

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'today': return <TodayScreen />;
    case 'report': return <ReportScreen id={route.id} key={route.id} />;
    case 'portfolio': return <PortfolioScreen />;
    case 'simulate': return <SimulateScreen />;
    case 'history': return <HistoryScreen />;
    case 'setup': return <SetupScreen />;
  }
}

export function App() {
  const route = useRoute();
  const demo = useDemo();
  const needsToken = useNeedsToken();
  return (
    <ToastProvider>
      <div className="app">
        {demo && <a href={href({ name: 'setup' })} className="chip ok demo-pill">Demo data</a>}
        {needsToken && route.name !== 'setup' ? (
          <main className="screen">
            <section className="card hero stack" style={{ alignItems: 'flex-start', marginTop: 40 }}>
              <h1 className="title-l">Connect this phone</h1>
              <p className="body">Your research server is private. Enter its access token once in Setup and you’re in.</p>
              <a className="btn primary" href={href({ name: 'setup' })}>Go to Setup</a>
            </section>
          </main>
        ) : (
          <Screen route={route} />
        )}
        <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => (
            <a key={t.label} href={href(t.route)} aria-current={route.name === t.route.name ? 'page' : undefined}>
              <Icon name={t.icon} size={21} />
              {t.label}
            </a>
          ))}
        </nav>
      </div>
    </ToastProvider>
  );
}
