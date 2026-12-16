import React, { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MapLayout } from './components/MapLayout';
import { SplashScreen } from './components/SplashScreen';
import { TopNav } from './components/TopNav';
import { AtlasProvider } from './context/AtlasContext';
import { AboutPage } from './pages/AboutPage';
import { AtlasRoute } from './pages/AtlasRoute';
import { ChallengesRoute } from './pages/ChallengesRoute';
import { CompareRoute } from './pages/CompareRoute';
import { InsightsPage } from './pages/InsightsPage';

/**
 * Translates legacy ?mode=compare / ?mode=challenges / etc. URLs into HashRouter routes on initial load.
 */
function migrateLegacyQueryRoute() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  if (mode && !window.location.hash) {
    const target =
      mode === 'compare' ||
      mode === 'challenges' ||
      mode === 'insights' ||
      mode === 'about'
        ? `#/${mode}`
        : '#/';
    const cleanUrl = `${window.location.pathname}${target}`;
    window.history.replaceState({}, '', cleanUrl);
  }
}

export const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    migrateLegacyQueryRoute();
  }, []);

  return (
    <AtlasProvider>
      <HashRouter>
        <div className="atlas-app">
          {showSplash && (
            <SplashScreen onComplete={() => setShowSplash(false)} />
          )}

          <TopNav />

          <Routes>
            <Route element={<MapLayout />}>
              <Route path="/" element={<AtlasRoute />} />
              <Route path="/compare" element={<CompareRoute />} />
              <Route path="/challenges" element={<ChallengesRoute />} />
            </Route>
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </HashRouter>
    </AtlasProvider>
  );
};

export default App;
