import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  Dices,
  ExternalLink,
  Layers,
  LocateFixed,
  MapPin,
  Maximize2,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  Admin1RegionProperties,
  CountryData,
  RegionInsight,
} from '../types/country';
import {
  formatArea,
  formatCompactNumber,
  formatCoordinates,
  formatDensity,
} from '../utils/countryUtils';
import { fetchRegionInsight } from '../utils/regionFacts';

interface RegionPanelProps {
  country: CountryData;
  regions: Admin1RegionProperties[];
  selectedRegion: Admin1RegionProperties | null;
  isLoadingMap: boolean;
  mapError: string | null;
  onSelectRegion: (region: Admin1RegionProperties, recenter?: boolean) => void;
  onClearRegion: () => void;
  onRecenterRegion: () => void;
  onExitDetail: () => void;
}

export const RegionPanel: React.FC<RegionPanelProps> = ({
  country,
  regions,
  selectedRegion,
  isLoadingMap,
  mapError,
  onSelectRegion,
  onClearRegion,
  onRecenterRegion,
  onExitDetail,
}) => {
  const [filter, setFilter] = useState('');
  const [insight, setInsight] = useState<RegionInsight | null>(null);
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);

  const sortedRegions = useMemo(() => {
    return regions.slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [regions]);

  const filteredRegions = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return sortedRegions;
    return sortedRegions.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.localName?.toLowerCase().includes(q) ?? false) ||
        (r.group?.toLowerCase().includes(q) ?? false) ||
        (r.code?.toLowerCase().includes(q) ?? false)
    );
  }, [sortedRegions, filter]);

  useEffect(() => {
    if (!selectedRegion) {
      setInsight(null);
      setIsLoadingInsight(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingInsight(true);

    fetchRegionInsight(selectedRegion, country.name, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setInsight(data);
          setIsLoadingInsight(false);
        }
      })
      .catch((err) => {
        if ((err as Error)?.name !== 'AbortError') {
          setIsLoadingInsight(false);
        }
      });

    return () => controller.abort();
  }, [selectedRegion, country.name]);

  const selectedIndex = useMemo(() => {
    if (!selectedRegion) return -1;
    return sortedRegions.findIndex((r) => r.id === selectedRegion.id);
  }, [sortedRegions, selectedRegion]);

  const sisterRegions = useMemo(() => {
    if (!selectedRegion) return [];
    const sameGroup = selectedRegion.group
      ? sortedRegions.filter(
          (r) => r.group === selectedRegion.group && r.id !== selectedRegion.id
        )
      : [];
    if (sameGroup.length > 0) return sameGroup.slice(0, 6);
    return sortedRegions
      .filter((r) => r.id !== selectedRegion.id)
      .slice(0, 6);
  }, [selectedRegion, sortedRegions]);

  const handleStep = (delta: number) => {
    if (!sortedRegions.length) return;
    const base = selectedIndex >= 0 ? selectedIndex : 0;
    const next =
      (base + delta + sortedRegions.length) % sortedRegions.length;
    onSelectRegion(sortedRegions[next], true);
  };

  const handleRandomRegion = () => {
    if (!sortedRegions.length) return;
    const pool = sortedRegions.filter((r) => r.id !== selectedRegion?.id);
    const pick =
      (pool.length ? pool : sortedRegions)[
        Math.floor(Math.random() * (pool.length || sortedRegions.length))
      ];
    if (pick) onSelectRegion(pick, true);
  };

  // State B: Specific Subdivision Facts
  if (selectedRegion) {
    const density =
      insight?.population && insight?.areaKm2
        ? formatDensity(insight.population, insight.areaKm2)
        : null;

    return (
      <aside
        key={`${country.cca3}-${selectedRegion.id}`}
        className="country-panel"
        aria-label={`Regional details for ${selectedRegion.name}`}
      >
        <div className="panel-subnav">
          <button
            type="button"
            className="subnav-back"
            onClick={onClearRegion}
          >
            <ArrowLeft size={14} />
            <span>All {sortedRegions.length} regions</span>
          </button>

          <div className="subnav-steppers">
            <button
              type="button"
              className="panel-icon-btn"
              title="Previous region"
              aria-label="Previous region"
              onClick={() => handleStep(-1)}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="panel-icon-btn"
              title="Next region"
              aria-label="Next region"
              onClick={() => handleStep(1)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="panel-header">
          <div className="panel-title-row">
            <div className="panel-flag-frame">
              <span
                className={`fi fi-${country.cca2.toLowerCase()} panel-flag`}
                aria-hidden="true"
              />
            </div>

            <div className="panel-headings">
              <div className="panel-region-line">
                <span>{selectedRegion.type || 'Region'}</span>
                {selectedRegion.group && (
                  <>
                    <span className="dot-sep">·</span>
                    <span>{selectedRegion.group}</span>
                  </>
                )}
              </div>
              <h1 className="panel-name">{selectedRegion.name}</h1>
              {(selectedRegion.localName || insight?.description) && (
                <p className="panel-subtitle">
                  {[selectedRegion.localName, insight?.description]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="panel-header-actions">
            <button
              type="button"
              className="panel-icon-btn"
              title="Center on region"
              aria-label="Center on region"
              onClick={onRecenterRegion}
            >
              <LocateFixed size={15} />
            </button>
            <button
              type="button"
              className="panel-icon-btn"
              title="Exit to world map"
              aria-label="Exit to world map"
              onClick={onExitDetail}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {insight?.didYouKnow && (
          <div className="fact-callout">
            <div className="fact-callout-label">
              <Sparkles size={13} />
              <span>Interesting Fact</span>
            </div>
            <p className="fact-callout-text">{insight.didYouKnow}</p>
          </div>
        )}

        {isLoadingInsight ? (
          <div className="insight-skeleton" aria-hidden="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line is-short" />
          </div>
        ) : insight?.summary ? (
          <div className="region-summary-block">
            <p className="panel-summary">{insight.summary}</p>
            {insight.wikipediaUrl && (
              <a
                className="wiki-link"
                href={insight.wikipediaUrl}
                target="_blank"
                rel="noreferrer"
              >
                <span>Read more on Wikipedia</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        ) : null}

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">
              <MapPin size={13} />
              <span>Capital / Seat</span>
            </div>
            <div className="stat-value">
              {isLoadingInsight ? '…' : insight?.capital || '—'}
            </div>
            <div className="stat-sub">{country.name}</div>
          </div>

          <div className="stat-card">
            <div className="stat-label">
              <Users size={13} />
              <span>Population</span>
            </div>
            <div className="stat-value">
              {isLoadingInsight
                ? '…'
                : formatCompactNumber(insight?.population ?? null)}
            </div>
            {insight?.population && (
              <div className="stat-sub">
                {insight.population.toLocaleString('en-US')}
              </div>
            )}
          </div>

          <div className="stat-card">
            <div className="stat-label">
              <Maximize2 size={13} />
              <span>Area</span>
            </div>
            <div className="stat-value">
              {isLoadingInsight
                ? '…'
                : insight?.areaKm2
                ? formatArea(insight.areaKm2)
                : '—'}
            </div>
            {density && <div className="stat-sub">Density: {density}</div>}
          </div>

          <div className="stat-card">
            <div className="stat-label">
              <Layers size={13} />
              <span>Subdivision</span>
            </div>
            <div className="stat-value">{selectedRegion.code || '—'}</div>
            <div className="stat-sub">{selectedRegion.type || 'Admin-1'}</div>
          </div>
        </div>

        {sisterRegions.length > 0 && (
          <div className="neighbors-section">
            <div className="section-label">
              <Layers size={13} />
              <span>
                {selectedRegion.group
                  ? `More in ${selectedRegion.group}`
                  : `More in ${country.name}`}
              </span>
            </div>
            <div className="neighbor-pills">
              {sisterRegions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="neighbor-pill"
                  onClick={() => onSelectRegion(item, true)}
                >
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="panel-footer">
          {typeof selectedRegion.lat === 'number' &&
          typeof selectedRegion.lng === 'number' ? (
            <span className="footer-coord">
              <Compass size={12} />
              {formatCoordinates([selectedRegion.lat, selectedRegion.lng])}
            </span>
          ) : (
            <span className="footer-coord">{country.name}</span>
          )}

          <button
            type="button"
            className="meta-badge meta-badge-btn"
            onClick={handleRandomRegion}
          >
            <Dices size={12} />
            <span>Random part</span>
          </button>
        </div>
      </aside>
    );
  }

  // State A: Country Internal Map Directory
  return (
    <aside
      key={`${country.cca3}-directory`}
      className="country-panel"
      aria-label={`Regions inside ${country.name}`}
    >
      <div className="panel-header">
        <div className="panel-title-row">
          <div className="panel-flag-frame">
            <span
              className={`fi fi-${country.cca2.toLowerCase()} panel-flag`}
              aria-hidden="true"
            />
          </div>

          <div className="panel-headings">
            <div className="panel-region-line">
              <span>Advanced Map</span>
              {sortedRegions.length > 0 && (
                <>
                  <span className="dot-sep">·</span>
                  <span>{sortedRegions.length} Parts</span>
                </>
              )}
            </div>
            <h1 className="panel-name">{country.name}</h1>
            <p className="panel-subtitle">
              Click any region on the map or pick below to read local facts.
            </p>
          </div>
        </div>

        <div className="panel-header-actions">
          <button
            type="button"
            className="panel-icon-btn"
            title="Discover random region"
            aria-label="Discover random region"
            onClick={handleRandomRegion}
          >
            <Dices size={15} />
          </button>
          <button
            type="button"
            className="panel-icon-btn"
            title="Back to world map"
            aria-label="Back to world map"
            onClick={onExitDetail}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {isLoadingMap ? (
        <div className="insight-skeleton">
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line is-short" />
        </div>
      ) : mapError ? (
        <p className="no-neighbors">{mapError}</p>
      ) : (
        <>
          <div className="region-filter-box">
            <Search size={14} className="search-icon" aria-hidden="true" />
            <input
              type="text"
              className="region-filter-input"
              placeholder={`Filter ${sortedRegions.length} regions...`}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label={`Filter regions in ${country.name}`}
            />
            {filter && (
              <button
                type="button"
                className="icon-btn-subtle"
                aria-label="Clear region filter"
                onClick={() => setFilter('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="region-directory-list">
            {filteredRegions.length === 0 ? (
              <div className="results-empty">No matching regions found.</div>
            ) : (
              filteredRegions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="region-dir-row"
                  onClick={() => onSelectRegion(item, true)}
                >
                  <div className="result-meta">
                    <span className="result-name">{item.name}</span>
                    <span className="result-sub">
                      {[item.type, item.group].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {item.code && <span className="result-code">{item.code}</span>}
                </button>
              ))
            )}
          </div>
        </>
      )}
    </aside>
  );
};
