import { useEffect, useState } from 'react';
import { api } from './lib/api';
import {
  IconPredict, IconBatch, IconHistory, IconInsights, IconMenu, IconSun, IconMoon
} from './components/Icons';
import PredictTab from './components/PredictTab';
import BatchTab from './components/BatchTab';
import HistoryTab from './components/HistoryTab';
import InsightsTab from './components/InsightsTab';

const THEME_KEY = 'churn_theme';
const TABS = ['predict', 'batch', 'history', 'insights'];

const initialTab = () => {
  const t = new URLSearchParams(window.location.search).get('tab');
  return TABS.includes(t) ? t : 'predict';
};

export default function App() {
  const [tab, setTab] = useState(initialTab);
  const [navOpen, setNavOpen] = useState(false);
  // Prediction history lives in the SQL database; we only track the count for the badge
  const [historyCount, setHistoryCount] = useState(0);
  const [health, setHealth] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth({ status: 'offline' }));
    api.history(1).then(d => setHistoryCount(d.stats.total)).catch(() => {});
  }, []);

  const refreshHistoryCount = () => {
    api.history(1).then(d => setHistoryCount(d.stats.total)).catch(() => {});
  };

  const navTo = (t) => {
    setTab(t);
    setNavOpen(false);
    // Deep-linkable tabs without a router dependency
    const url = t === 'predict' ? window.location.pathname : `?tab=${t}`;
    window.history.replaceState(null, '', url);
  };

  const navItems = [
    { id: 'predict', label: 'Predict', Icon: IconPredict },
    { id: 'batch', label: 'Batch Scoring', Icon: IconBatch },
    { id: 'history', label: 'History', Icon: IconHistory, badge: historyCount || null },
    { id: 'insights', label: 'Model Insights', Icon: IconInsights }
  ];

  const healthChip = health?.status === 'ok'
    ? { cls: 'ok', text: `${health.champion_model} · AUC ${health.roc_auc?.toFixed(3) ?? '—'}` }
    : health?.status === 'degraded'
      ? { cls: 'warn', text: 'Model artifacts missing' }
      : health
        ? { cls: 'err', text: 'API offline' }
        : { cls: '', text: 'Connecting…' };

  return (
    <div className="layout">
      {navOpen && <div className="overlay" onClick={() => setNavOpen(false)} />}

      {/* ── Sidebar ── */}
      <aside className={`sidebar${navOpen ? ' open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">CG</div>
          <div>
            <div className="brand-name">ChurnGuard</div>
            <div className="brand-sub">Analytics</div>
          </div>
        </div>

        <nav className="sidenav" aria-label="Primary">
          {navItems.map(({ id, label, Icon, badge }) => (
            <button key={id} className={`nav-btn${tab === id ? ' active' : ''}`}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => navTo(id)}>
              <Icon />
              <span>{label}</span>
              {badge ? <span className="nav-badge">{badge}</span> : null}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className={`model-chip ${healthChip.cls}`}>
            <span className="model-dot" />
            <span>{healthChip.text}</span>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="main">
        <header className="topbar">
          <button className="menu-btn" aria-label="Open navigation" onClick={() => setNavOpen(true)}>
            <IconMenu />
          </button>
          <h1 className="topbar-title">
            {navItems.find(n => n.id === tab)?.label}
          </h1>
          <div className="topbar-actions">
            <button
              className="theme-btn"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
          </div>
        </header>

        <main className="content">
          <div key={tab} className="tab-panel">
            {tab === 'predict' && <PredictTab onPrediction={refreshHistoryCount} />}
            {tab === 'batch' && <BatchTab onScored={refreshHistoryCount} />}
            {tab === 'history' && <HistoryTab onActivity={refreshHistoryCount} />}
            {tab === 'insights' && <InsightsTab />}
          </div>
        </main>
      </div>
    </div>
  );
}
