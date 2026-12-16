import React, { useCallback, useEffect, useState } from 'react';
import { Minus, Moon, Plus, RotateCcw, Sun } from 'lucide-react';
import { CountryPanel } from './components/CountryPanel';
import { SearchBar } from './components/SearchBar';
import { WorldMap } from './components/WorldMap';
import type { CountryData, ThemeMode } from './types/country';
import { COUNTRIES, COUNTRIES_BY_CCA3 } from './utils/countryUtils';

function getInitialCountry(): CountryData | null {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('c')?.toUpperCase();
  if (code && COUNTRIES_BY_CCA3.has(code)) {
    return COUNTRIES_BY_CCA3.get(code) ?? null;
  }
  return null;
}

function getInitialTheme(): ThemeMode {
  const saved = window.localStorage.getItem('terra-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

export const App: React.FC = () => {
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(
    getInitialCountry
  );
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [focusRequest, setFocusRequest] = useState(0);
  const [resetRequest, setResetRequest] = useState(0);
  const [zoomCommand, setZoomCommand] = useState<{
    type: 'in' | 'out';
    seq: number;
  } | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('terra-theme', theme);
  }, [theme]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedCountry) {
      url.searchParams.set('c', selectedCountry.cca3);
    } else {
      url.searchParams.delete('c');
    }
    window.history.replaceState({}, '', url.toString());
  }, [selectedCountry]);

  const handleSelectCountry = useCallback((country: CountryData) => {
    setSelectedCountry(country);
    setFocusRequest((n) => n + 1);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedCountry(null);
    setResetRequest((n) => n + 1);
  }, []);

  const handleRandomCountry = useCallback(() => {
    const pool = COUNTRIES.filter(
      (c) => c.independent && c.cca3 !== selectedCountry?.cca3
    );
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      handleSelectCountry(pick);
    }
  }, [selectedCountry, handleSelectCountry]);

  return (
    <main className="atlas-app">
      <WorldMap
        selectedCountry={selectedCountry}
        onSelectCountry={handleSelectCountry}
        focusRequest={focusRequest}
        resetRequest={resetRequest}
        zoomCommand={zoomCommand}
      />

      <SearchBar
        selectedCountry={selectedCountry}
        onSelectCountry={handleSelectCountry}
        onClearSelection={handleClearSelection}
        onRandomCountry={handleRandomCountry}
      />

      {selectedCountry && (
        <CountryPanel
          key={selectedCountry.cca3}
          country={selectedCountry}
          onClose={handleClearSelection}
          onRecenter={() => setFocusRequest((n) => n + 1)}
          onSelectCountry={handleSelectCountry}
        />
      )}

      {!selectedCountry && (
        <div className="canvas-hint" aria-hidden="true">
          Click any country on the map or press <kbd>/</kbd> to search
        </div>
      )}

      <div className="map-controls" role="group" aria-label="Map controls">
        <button
          type="button"
          className="control-btn"
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() =>
            setZoomCommand((prev) => ({ type: 'in', seq: (prev?.seq ?? 0) + 1 }))
          }
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          className="control-btn"
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() =>
            setZoomCommand((prev) => ({ type: 'out', seq: (prev?.seq ?? 0) + 1 }))
          }
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          className="control-btn"
          title="Reset world view"
          aria-label="Reset world view"
          onClick={() => setResetRequest((n) => n + 1)}
        >
          <RotateCcw size={15} />
        </button>
        <div className="control-divider" />
        <button
          type="button"
          className="control-btn"
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      </div>
    </main>
  );
};

export default App;
