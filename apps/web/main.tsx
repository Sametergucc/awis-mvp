import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LandingPage } from './LandingPage';
import { LivePanel } from './LivePanel';
import { Panel } from './Panel';
import { UsdtYieldDemo } from './UsdtYieldDemo';
import type { AppView } from './ui';
import './panel.css';

function resolveView(search: string): AppView {
  if (search === '?usdt') return 'usdt';
  if (search === '?testnet') return 'testnet';
  if (search === '?app' || search === '?local' || search === '?phase6') return 'local';
  return 'landing';
}

function viewToSearch(view: AppView): string {
  if (view === 'usdt') return '?usdt';
  if (view === 'testnet') return '?testnet';
  if (view === 'local') return '?app';
  return '';
}

function App() {
  const [view, setView] = useState<AppView>(() => resolveView(window.location.search));

  useEffect(() => {
    const onPop = () => setView(resolveView(window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(next: AppView) {
    const target = window.location.pathname + viewToSearch(next);
    if (window.location.pathname + window.location.search !== target) {
      window.history.pushState(null, '', target);
    }
    setView(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  if (view === 'usdt') return <UsdtYieldDemo onNavigate={navigate} />;
  if (view === 'testnet') return <LivePanel onNavigate={navigate} />;
  if (view === 'local') return <Panel onNavigate={navigate} />;
  return <LandingPage onNavigate={navigate} />;
}

createRoot(document.getElementById('root')!).render(<App />);
