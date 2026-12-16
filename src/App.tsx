import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Layers,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { CountryDetailMap } from './components/CountryDetailMap';
import { CountryPanel } from './components/CountryPanel';
import { RegionPanel } from './components/RegionPanel';
import { SearchBar } from './components/SearchBar';
import { WorldMap } from './components/WorldMap';
import type {
  Admin1RegionProperties,
  CountryData,
  ThemeMode,
} from './types/country';
import { COUNTRIES, COUNTRIES_BY_CCA3 } from './utils/countryUtils';
import {
  fetchCountryAdmin1,
  hasAdmin1Map,
  type Admin1Feature,
} from './utils/regionFacts';

function getInitialCountry(): CountryData | null {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('c')?.toUpperCase();
  if (code && COUNTRIES_BY_CCA3.has(code)) {
    return COUNTRIES_BY_CCA3.get(code) ?? null;
  }
  return null;
}

function getInitialDetailFlag(initialCountry: CountryData | null): boolean {
  if (!initialCountry || !hasAdmin1Map(initialCountry.cca3)) return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === 'detail';
}

function getInitialTheme(): ThemeMode {
  const saved = window.localStorage.getItem('terra-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

function getInitialAdvancedMode(): boolean {
  const saved = window.localStorage.getItem('terra-advanced-mode');
  if (saved === 'false') return false;
  return true;
}

export const App: React.FC = () => {
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(
    getInitialCountry
  );
  const [viewMode, setViewMode] = useState<'world' | 'detail'>(() =>
    getInitialDetailFlag(getInitialCountry()) ? 'detail' : 'world'
  );
  const [advancedMode, setAdvancedMode] = useState<boolean>(
    getInitialAdvancedMode
  );
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  const [focusRequest, setFocusRequest] = useState(0);
  const [resetRequest, setResetRequest] = useState(0);
  const [detailFocusRequest, setDetailFocusRequest] = useState(0);
  const [detailResetRequest, setDetailResetRequest] = useState(0);
  const [zoomCommand, setZoomCommand] = useState<{
    type: 'in' | 'out';
    seq: number;
  } | null>(null);

  const [detailFeatures, setDetailFeatures] = useState<Admin1Feature[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectedRegion, setSelectedRegion] =
    useState<Admin1RegionProperties | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('terra-theme', theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem('terra-advanced-mode', String(advancedMode));
  }, [advancedMode]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedCountry) {
      url.searchParams.set('c', selectedCountry.cca3);
      if (viewMode === 'detail') {
        url.searchParams.set('view', 'detail');
      } else {
        url.searchParams.delete('view');
      }
    } else {
      url.searchParams.delete('c');
      url.searchParams.delete('view');
    }
    window.history.replaceState({}, '', url.toString());
  }, [selectedCountry, viewMode]);

  // Load Admin-1 TopoJSON when entering detail mode for a country
  useEffect(() => {
    if (viewMode !== 'detail' || !selectedCountry) {
      return;
    }

    const controller = new AbortController();
    setIsLoadingDetail(true);
    setDetailError(null);
    setDetailFeatures([]);
    setSelectedRegion(null);

    fetchCountryAdmin1(selectedCountry.cca3, controller.signal)
      .then((feats) => {
        if (!controller.signal.aborted) {
          setDetailFeatures(feats);
          setIsLoadingDetail(false);
        }
      })
      .catch((err) => {
        if ((err as Error)?.name !== 'AbortError') {
          setDetailError('Internal regional map unavailable for this territory.');
          setIsLoadingDetail(false);
        }
      });

    return () => controller.abort();
  }, [viewMode, selectedCountry]);

  const handleSelectCountry = useCallback((country: CountryData) => {
    setSelectedCountry(country);
    setViewMode('world');
    setFocusRequest((n) => n + 1);
  }, []);

  const handleClearSelection = useCallback(() => {
    setViewMode('world');
    setSelectedRegion(null);
    setSelectedCountry(null);
    setResetRequest((n) => n + 1);
  }, []);

  const handleEnterDetailMode = useCallback((country: CountryData) => {
    if (!hasAdmin1Map(country.cca3)) return;
    setSelectedCountry(country);
    setSelectedRegion(null);
    setViewMode('detail');
  }, []);

  const handleExitDetailMode = useCallback(() => {
    setViewMode('world');
    setSelectedRegion(null);
    setFocusRequest((n) => n + 1);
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

  // Esc key navigates back cleanly inside detail mode
  useEffect(() => {
    if (viewMode !== 'detail') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedRegion) {
          setSelectedRegion(null);
        } else {
          handleExitDetailMode();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, selectedRegion, handleExitDetailMode]);

  const isDetailActive = viewMode === 'detail' && selectedCountry !== null;
  const regionPropsList = detailFeatures.map((f) => f.properties);

  return (
    <main className="atlas-app">
      {isDetailActive ? (
        <CountryDetailMap
          country={selectedCountry}
          features={detailFeatures}
          selectedRegion={selectedRegion}
          onSelectRegion={(region) => setSelectedRegion(region)}
          focusRequest={detailFocusRequest}
          resetRequest={detailResetRequest}
          zoomCommand={zoomCommand}
        />
      ) : (
        <WorldMap
          selectedCountry={selectedCountry}
          advancedMode={advancedMode}
          onSelectCountry={handleSelectCountry}
          onEnterDetailMode={handleEnterDetailMode}
          focusRequest={focusRequest}
          resetRequest={resetRequest}
          zoomCommand={zoomCommand}
        />
      )}

      {isDetailActive ? (
        <div className="detail-top-bar">
          <button
            type="button"
            className="back-world-btn"
            onClick={handleExitDetailMode}
          >
            <ArrowLeft size={15} />
            <span>World Map</span>
          </button>

          <div className="detail-crumb">
            <span
              className={`fi fi-${selectedCountry.cca2.toLowerCase()} crumb-flag`}
              aria-hidden="true"
            />
            <span className="crumb-country">{selectedCountry.name}</span>
            <span className="crumb-badge">Internal Map</span>
          </div>
        </div>
      ) : (
        <SearchBar
          selectedCountry={selectedCountry}
          onSelectCountry={handleSelectCountry}
          onClearSelection={handleClearSelection}
          onRandomCountry={handleRandomCountry}
        />
      )}

      {isDetailActive ? (
        <RegionPanel
          country={selectedCountry}
          regions={regionPropsList}
          selectedRegion={selectedRegion}
          isLoadingMap={isLoadingDetail}
          mapError={detailError}
          onSelectRegion={(region, recenter) => {
            setSelectedRegion(region);
            if (recenter) {
              setDetailFocusRequest((n) => n + 1);
            }
          }}
          onClearRegion={() => setSelectedRegion(null)}
          onRecenterRegion={() => setDetailFocusRequest((n) => n + 1)}
          onExitDetail={handleExitDetailMode}
        />
      ) : (
        selectedCountry && (
          <CountryPanel
            key={selectedCountry.cca3}
            country={selectedCountry}
            advancedMode={advancedMode}
            onClose={handleClearSelection}
            onRecenter={() => setFocusRequest((n) => n + 1)}
            onSelectCountry={handleSelectCountry}
            onEnterDetailMode={() => handleEnterDetailMode(selectedCountry)}
          />
        )
      )}

      {!isDetailActive && !selectedCountry && (
        <div className="canvas-hint" aria-hidden="true">
          Click any country or press <kbd>/</kbd> to search
          {advancedMode ? ' · Double-tap focused country for regional map' : ''}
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
          title={isDetailActive ? 'Reset country view' : 'Reset world view'}
          aria-label={isDetailActive ? 'Reset country view' : 'Reset world view'}
          onClick={() => {
            if (isDetailActive) {
              setDetailResetRequest((n) => n + 1);
            } else {
              setResetRequest((n) => n + 1);
            }
          }}
        >
          <RotateCcw size={15} />
        </button>
        <div className="control-divider" />
        <button
          type="button"
          className={`control-btn ${advancedMode ? 'is-toggled' : ''}`}
          title={
            advancedMode
              ? 'Advanced Mode: On (double-tap a focused country to open its internal map)'
              : 'Advanced Mode: Off (enable to explore internal country maps)'
          }
          aria-label="Toggle Advanced Mode"
          aria-pressed={advancedMode}
          onClick={() => {
            setAdvancedMode((prev) => {
              const next = !prev;
              if (!next && viewMode === 'detail') {
                setViewMode('world');
                setSelectedRegion(null);
              }
              return next;
            });
          }}
        >
          <Layers size={15} />
        </button>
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
