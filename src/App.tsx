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
import { AboutPanel } from './components/AboutPanel';
import { ChallengePanel } from './components/ChallengePanel';
import { ComparePanel } from './components/ComparePanel';
import { CountryDetailMap } from './components/CountryDetailMap';
import { CountryPanel } from './components/CountryPanel';
import { InsightsPanel } from './components/InsightsPanel';
import { RegionPanel } from './components/RegionPanel';
import { SearchBar } from './components/SearchBar';
import { SideNav } from './components/SideNav';
import { WorldMap } from './components/WorldMap';
import type {
  Admin1RegionProperties,
  AppSection,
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

function getInitialSection(): AppSection {
  const params = new URLSearchParams(window.location.search);
  const sec = params.get('mode');
  if (
    sec === 'compare' ||
    sec === 'challenges' ||
    sec === 'insights' ||
    sec === 'about'
  ) {
    return sec;
  }
  return 'atlas';
}

function getDefaultCompareList(): CountryData[] {
  const defaults = ['JPN', 'FRA']
    .map((code) => COUNTRIES_BY_CCA3.get(code))
    .filter((c): c is CountryData => Boolean(c));
  return defaults;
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
  const [activeSection, setActiveSection] =
    useState<AppSection>(getInitialSection);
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

  const [comparedCountries, setComparedCountries] = useState<CountryData[]>(
    getDefaultCompareList
  );

  const [challengePick, setChallengePick] = useState<{
    country: CountryData | null;
    seq: number;
  }>({ country: null, seq: 0 });
  const [challengeHighlights, setChallengeHighlights] = useState<{
    correctCca3: string | null;
    wrongCca3: string | null;
  }>({ correctCca3: null, wrongCca3: null });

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
    if (activeSection !== 'atlas') {
      url.searchParams.set('mode', activeSection);
      url.searchParams.delete('c');
      url.searchParams.delete('view');
    } else {
      url.searchParams.delete('mode');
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
    }
    window.history.replaceState({}, '', url.toString());
  }, [activeSection, selectedCountry, viewMode]);

  // Load Admin-1 TopoJSON when entering detail mode for a country
  useEffect(() => {
    if (activeSection !== 'atlas' || viewMode !== 'detail' || !selectedCountry) {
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
  }, [activeSection, viewMode, selectedCountry]);

  const handleSelectSection = useCallback(
    (section: AppSection) => {
      setActiveSection(section);
      if (section === 'compare' || section === 'challenges') {
        setViewMode('world');
        setResetRequest((n) => n + 1);
      }
      if (section === 'compare' && selectedCountry) {
        setComparedCountries((prev) => {
          if (prev.some((c) => c.cca3 === selectedCountry.cca3)) return prev;
          const partner = prev[0] ?? COUNTRIES_BY_CCA3.get('FRA') ?? prev[1];
          return partner && partner.cca3 !== selectedCountry.cca3
            ? [selectedCountry, partner]
            : [selectedCountry];
        });
      }
    },
    [selectedCountry]
  );

  const handleSelectCountry = useCallback((country: CountryData) => {
    setActiveSection('atlas');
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
    setActiveSection('atlas');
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

  const handleAddCompareCountry = useCallback((country: CountryData) => {
    setComparedCountries((prev) => {
      if (prev.some((c) => c.cca3 === country.cca3)) return prev;
      if (prev.length >= 5) return prev;
      return [...prev, country];
    });
  }, []);

  const handleToggleCompareCountry = useCallback((country: CountryData) => {
    setComparedCountries((prev) => {
      if (prev.some((c) => c.cca3 === country.cca3)) {
        return prev.length > 1
          ? prev.filter((c) => c.cca3 !== country.cca3)
          : prev;
      }
      if (prev.length >= 5) return prev;
      return [...prev, country];
    });
  }, []);

  const handleRemoveCompareCountry = useCallback((cca3: string) => {
    setComparedCountries((prev) =>
      prev.length > 1 ? prev.filter((c) => c.cca3 !== cca3) : prev
    );
  }, []);

  // Esc key handler for detail mode
  useEffect(() => {
    if (activeSection !== 'atlas' || viewMode !== 'detail') return;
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
  }, [activeSection, viewMode, selectedRegion, handleExitDetailMode]);

  const isDetailActive =
    activeSection === 'atlas' && viewMode === 'detail' && selectedCountry !== null;
  const regionPropsList = detailFeatures.map((f) => f.properties);

  const hasRightPanel =
    activeSection !== 'atlas' || selectedCountry !== null || isDetailActive;

  return (
    <main className="atlas-app">
      <SideNav
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        compareCount={comparedCountries.length}
      />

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
          activeSection={activeSection}
          selectedCountry={selectedCountry}
          comparedCountries={comparedCountries}
          challengeHighlights={challengeHighlights}
          advancedMode={advancedMode}
          hasSidePanel={hasRightPanel}
          onSelectCountry={handleSelectCountry}
          onToggleCompareCountry={handleToggleCompareCountry}
          onChallengePickCountry={(c) =>
            setChallengePick((prev) => ({ country: c, seq: prev.seq + 1 }))
          }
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
      ) : activeSection === 'atlas' ? (
        <SearchBar
          selectedCountry={selectedCountry}
          onSelectCountry={handleSelectCountry}
          onClearSelection={handleClearSelection}
          onRandomCountry={handleRandomCountry}
        />
      ) : null}

      {activeSection === 'atlas' && isDetailActive && (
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
      )}

      {activeSection === 'atlas' && !isDetailActive && selectedCountry && (
        <CountryPanel
          key={selectedCountry.cca3}
          country={selectedCountry}
          advancedMode={advancedMode}
          onClose={handleClearSelection}
          onRecenter={() => setFocusRequest((n) => n + 1)}
          onSelectCountry={handleSelectCountry}
          onEnterDetailMode={() => handleEnterDetailMode(selectedCountry)}
        />
      )}

      {activeSection === 'compare' && (
        <ComparePanel
          comparedCountries={comparedCountries}
          onAddCountry={handleAddCompareCountry}
          onRemoveCountry={handleRemoveCompareCountry}
          onResetDefault={() => setComparedCountries(getDefaultCompareList())}
          onInspectCountry={handleSelectCountry}
        />
      )}

      {activeSection === 'challenges' && (
        <ChallengePanel
          pickedMapCountry={challengePick.country}
          pickSeq={challengePick.seq}
          onHighlightState={(correctCca3, wrongCca3) =>
            setChallengeHighlights({ correctCca3, wrongCca3 })
          }
          onInspectCountry={handleSelectCountry}
        />
      )}

      {activeSection === 'insights' && (
        <InsightsPanel onSelectCountry={handleSelectCountry} />
      )}

      {activeSection === 'about' && <AboutPanel />}

      {activeSection === 'atlas' && !isDetailActive && !selectedCountry && (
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
