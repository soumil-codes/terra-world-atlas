import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Globe,
  Layers,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAtlas } from '../context/AtlasContext';
import type { AppSection } from '../types/country';
import { CountryDetailMap } from './CountryDetailMap';
import { WorldMap } from './WorldMap';

export const MapLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    theme,
    toggleTheme,
    advancedMode,
    toggleAdvancedMode,
    isGlobe3D,
    toggleGlobe3D,
    selectedCountry,
    viewMode,
    selectedRegion,
    detailFeatures,
    selectRegion,
    selectCountry,
    enterDetailMode,
    exitDetailMode,
    comparedCountries,
    compareWidth,
    toggleCompareCountry,
    triggerChallengePick,
    challengeHighlights,
    focusRequest,
    resetRequest,
    detailFocusRequest,
    detailResetRequest,
    zoomCommand,
    requestZoom,
    requestResetView,
  } = useAtlas();

  let activeSection: AppSection = 'atlas';
  if (location.pathname.startsWith('/compare')) activeSection = 'compare';
  else if (location.pathname.startsWith('/challenges')) activeSection = 'challenges';

  const isDetailActive =
    activeSection === 'atlas' && viewMode === 'detail' && selectedCountry !== null;

  // Esc key navigates cleanly in detail mode
  useEffect(() => {
    if (!isDetailActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedRegion) {
          selectRegion(null);
        } else {
          exitDetailMode();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDetailActive, selectedRegion, selectRegion, exitDetailMode]);

  const hasRightPanel =
    activeSection !== 'atlas' || selectedCountry !== null || isDetailActive;

  let controlsRightOffset = '20px';
  if (activeSection === 'compare') {
    controlsRightOffset = `calc(min(${compareWidth}px, 92vw) + 34px)`;
  } else if (hasRightPanel) {
    controlsRightOffset = '426px';
  }

  return (
    <div className="map-workspace">
      {isDetailActive ? (
        <CountryDetailMap
          country={selectedCountry}
          features={detailFeatures}
          selectedRegion={selectedRegion}
          onSelectRegion={(region) => selectRegion(region)}
          focusRequest={detailFocusRequest}
          resetRequest={detailResetRequest}
          zoomCommand={zoomCommand}
        />
      ) : (
        <WorldMap
          activeSection={activeSection}
          theme={theme}
          selectedCountry={selectedCountry}
          comparedCountries={comparedCountries}
          compareWidth={compareWidth}
          challengeHighlights={challengeHighlights}
          advancedMode={advancedMode}
          isGlobe3D={isGlobe3D}
          hasSidePanel={hasRightPanel}
          onSelectCountry={(country) => {
            selectCountry(country);
            if (activeSection !== 'atlas') navigate('/');
          }}
          onToggleCompareCountry={toggleCompareCountry}
          onChallengePickCountry={triggerChallengePick}
          onEnterDetailMode={enterDetailMode}
          focusRequest={focusRequest}
          resetRequest={resetRequest}
          zoomCommand={zoomCommand}
        />
      )}

      {isDetailActive && (
        <div className="detail-top-bar">
          <button
            type="button"
            className="back-world-btn"
            onClick={exitDetailMode}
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
      )}

      <Outlet />

      {activeSection === 'atlas' && !isDetailActive && !selectedCountry && (
        <div className="canvas-hint" aria-hidden="true">
          Click any country or press <kbd>/</kbd> to search
          {advancedMode ? ' · Double-tap focused country for regional map' : ''}
        </div>
      )}

      <div
        className={`map-controls ${hasRightPanel ? 'has-panel' : ''}`}
        style={{ '--controls-right': controlsRightOffset } as React.CSSProperties}
        role="group"
        aria-label="Map controls"
      >
        <button
          type="button"
          className="control-btn"
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() => requestZoom('in')}
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          className="control-btn"
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() => requestZoom('out')}
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          className="control-btn"
          title={isDetailActive ? 'Reset country view' : 'Reset world view'}
          aria-label={isDetailActive ? 'Reset country view' : 'Reset world view'}
          onClick={() => requestResetView(isDetailActive)}
        >
          <RotateCcw size={15} />
        </button>
        <div className="control-divider" />
        <button
          type="button"
          className={`control-btn control-btn-3d ${isGlobe3D ? 'is-toggled' : ''}`}
          title={
            isDetailActive
              ? '3D Globe (return to World Map to switch between 3D and 2D)'
              : isGlobe3D
                ? '3D Globe: On (switch to 2D flat map)'
                : '3D Globe: Off (switch to 3D globe)'
          }
          aria-label="Toggle 3D globe"
          aria-pressed={isGlobe3D}
          disabled={isDetailActive}
          onClick={toggleGlobe3D}
        >
          <Globe size={15} />
          <span className="control-3d-tag" aria-hidden="true">
            3D
          </span>
        </button>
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
          onClick={toggleAdvancedMode}
        >
          <Layers size={15} />
        </button>
        <button
          type="button"
          className="control-btn"
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          onClick={toggleTheme}
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      </div>
    </div>
  );
};
