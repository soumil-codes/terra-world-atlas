import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { CountryData } from '../types/country';
import {
  formatArea,
  formatCompactNumber,
  formatDensity,
  getLocalTimeInfo,
  searchCountries,
} from '../utils/countryUtils';
import {
  formatTimeDifference,
  getCompareColor,
  getGreatCircleDistanceKm,
} from '../utils/geoMath';

interface ComparePanelProps {
  comparedCountries: CountryData[];
  width: number;
  onWidthChange: (width: number) => void;
  onAddCountry: (country: CountryData) => void;
  onRemoveCountry: (cca3: string) => void;
  onResetDefault: () => void;
  onInspectCountry: (country: CountryData) => void;
}

const MAX_COMPARE = 5;

export const ComparePanel: React.FC<ComparePanelProps> = ({
  comparedCountries,
  width,
  onWidthChange,
  onAddCountry,
  onRemoveCountry,
  onResetDefault,
  onInspectCountry,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [isResizing, setIsResizing] = useState(false);
  const dragStartRef = useRef<{ clientX: number; startWidth: number } | null>(
    null
  );

  useEffect(() => {
    if (!isResizing) return;

    const onPointerMove = (e: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const delta = start.clientX - e.clientX;
      const maxAllowed = Math.min(920, window.innerWidth - 120);
      const next = Math.max(360, Math.min(maxAllowed, start.startWidth + delta));
      onWidthChange(next);
    };

    const onPointerUp = () => {
      setIsResizing(false);
      dragStartRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isResizing, onWidthChange]);

  const candidates = useMemo(() => {
    const selectedSet = new Set(comparedCountries.map((c) => c.cca3));
    return searchCountries(query, 'All', 14).filter(
      (c) => !selectedSet.has(c.cca3)
    );
  }, [query, comparedCountries]);

  const maxPop = useMemo(() => {
    return Math.max(1, ...comparedCountries.map((c) => c.population ?? 0));
  }, [comparedCountries]);

  const maxArea = useMemo(() => {
    return Math.max(1, ...comparedCountries.map((c) => c.area || 0));
  }, [comparedCountries]);

  const baseCountry = comparedCountries[0] ?? null;
  const isStretched = width >= 660;

  return (
    <aside
      className={`compare-panel ${isResizing ? 'is-resizing' : ''}`}
      style={{ '--compare-width': `${width}px` } as React.CSSProperties}
      aria-label="Country comparison"
    >
      <div
        className="compare-resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize comparison panel"
        title="Drag left or right to stretch comparison panel"
        onPointerDown={(e) => {
          e.preventDefault();
          dragStartRef.current = { clientX: e.clientX, startWidth: width };
          setIsResizing(true);
        }}
      >
        <span className="resize-grip" aria-hidden="true" />
      </div>

      <div className="compare-header">
        <div>
          <div className="panel-region-line">
            <span>Compare Mode</span>
            <span className="dot-sep">·</span>
            <span>
              {comparedCountries.length} / {MAX_COMPARE} Countries
            </span>
          </div>
          <h1 className="compare-title">Side-by-Side Comparison</h1>
          <p className="panel-subtitle">
            Click countries on the map, drag the left edge to stretch, or add up to 5.
          </p>
        </div>

        <div className="compare-header-actions">
          <button
            type="button"
            className="panel-icon-btn"
            title={isStretched ? 'Compact width' : 'Stretch wider'}
            aria-label={isStretched ? 'Compact width' : 'Stretch wider'}
            onClick={() => onWidthChange(isStretched ? 470 : 760)}
          >
            {isStretched ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          {comparedCountries.length > 2 && (
            <button
              type="button"
              className="subnav-back"
              onClick={onResetDefault}
              title="Reset to 2 countries"
            >
              Reset to 2
            </button>
          )}

          {comparedCountries.length < MAX_COMPARE && (
            <button
              type="button"
              className={`add-compare-btn ${isAdding ? 'is-open' : ''}`}
              onClick={() => {
                setIsAdding((v) => !v);
                setQuery('');
              }}
            >
              {isAdding ? <X size={14} /> : <Plus size={14} />}
              <span>{isAdding ? 'Done' : 'Add Country'}</span>
            </button>
          )}
        </div>
      </div>

      {isAdding && (
        <div className="compare-picker">
          <div className="region-filter-box">
            <Search size={14} className="search-icon" aria-hidden="true" />
            <input
              type="text"
              className="region-filter-input"
              placeholder="Search country to add..."
              value={query}
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="compare-picker-list">
            {candidates.slice(0, 6).map((c) => (
              <button
                key={c.cca3}
                type="button"
                className="result-row"
                onClick={() => {
                  onAddCountry(c);
                  setQuery('');
                  if (comparedCountries.length + 1 >= MAX_COMPARE) {
                    setIsAdding(false);
                  }
                }}
              >
                <span
                  className={`fi fi-${c.cca2.toLowerCase()} result-flag`}
                  aria-hidden="true"
                />
                <div className="result-meta">
                  <span className="result-name">{c.name}</span>
                  <span className="result-sub">
                    {c.capital[0] ? `${c.capital[0]} · ` : ''}
                    {c.region}
                  </span>
                </div>
                <span className="result-code">{c.cca3}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {comparedCountries.length === 0 ? (
        <div className="compare-empty">
          <Sparkles size={20} />
          <p>Select countries on the map or click Add Country to start comparing.</p>
        </div>
      ) : (
        <div className="compare-scroll-area">
          <div
            className="compare-grid"
            style={{
              gridTemplateColumns: `repeat(${comparedCountries.length}, minmax(180px, 1fr))`,
            }}
          >
            {comparedCountries.map((country, idx) => {
              const col = getCompareColor(idx);
              const localTime = getLocalTimeInfo(country.timezones);
              const timeDiff =
                idx > 0 && baseCountry
                  ? formatTimeDifference(
                      baseCountry.timezones[0],
                      country.timezones[0]
                    )
                  : null;
              const distanceKm =
                idx > 0 && baseCountry
                  ? getGreatCircleDistanceKm(baseCountry.latlng, country.latlng)
                  : null;
              const popPct = country.population
                ? Math.max(4, Math.round((country.population / maxPop) * 100))
                : 0;
              const areaPct = country.area
                ? Math.max(4, Math.round((country.area / maxArea) * 100))
                : 0;
              const density = formatDensity(country.population, country.area);
              const primaryCurrency = country.currencies[0];

              return (
                <div key={country.cca3} className="compare-column">
                  <div className="compare-col-head">
                    <div className="compare-col-id">
                      <span
                        className="compare-color-dot"
                        style={{ backgroundColor: col.fill }}
                        aria-hidden="true"
                      />
                      <span
                        className={`fi fi-${country.cca2.toLowerCase()} result-flag`}
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        className="compare-country-link"
                        onClick={() => onInspectCountry(country)}
                        title={`Open ${country.name} in Atlas`}
                      >
                        {country.name}
                      </button>
                    </div>
                    {comparedCountries.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn-subtle"
                        aria-label={`Remove ${country.name}`}
                        title={`Remove ${country.name}`}
                        onClick={() => onRemoveCountry(country.cca3)}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <div className="compare-metrics">
                    <div className="compare-metric-row">
                      <span className="cmp-label">Population</span>
                      <span className="cmp-val">
                        {formatCompactNumber(country.population)}
                      </span>
                      <div className="cmp-bar-track">
                        <div
                          className="cmp-bar-fill"
                          style={{
                            width: `${popPct}%`,
                            backgroundColor: col.fill,
                          }}
                        />
                      </div>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">Area</span>
                      <span className="cmp-val">{formatArea(country.area)}</span>
                      <div className="cmp-bar-track">
                        <div
                          className="cmp-bar-fill"
                          style={{
                            width: `${areaPct}%`,
                            backgroundColor: col.fill,
                          }}
                        />
                      </div>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">Density</span>
                      <span className="cmp-val">{density || '—'}</span>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">Capital</span>
                      <span className="cmp-val">
                        {country.capital[0] || '—'}
                      </span>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">Local Time</span>
                      <span className="cmp-val">
                        {localTime ? localTime.time : '—'}
                        {timeDiff && (
                          <span className="cmp-sub-badge">{timeDiff}</span>
                        )}
                      </span>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">
                        {idx === 0 ? 'Reference' : `From ${baseCountry?.name}`}
                      </span>
                      <span className="cmp-val">
                        {idx === 0
                          ? 'Primary (#1)'
                          : distanceKm !== null
                          ? `${distanceKm.toLocaleString('en-US')} km`
                          : '—'}
                      </span>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">Currency</span>
                      <span className="cmp-val">
                        {primaryCurrency
                          ? `${primaryCurrency.code}${
                              primaryCurrency.symbol
                                ? ` (${primaryCurrency.symbol})`
                                : ''
                            }`
                          : '—'}
                      </span>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">Languages</span>
                      <span className="cmp-val">
                        {country.languages.slice(0, 2).join(', ') || '—'}
                      </span>
                    </div>

                    <div className="compare-metric-row">
                      <span className="cmp-label">Region</span>
                      <span className="cmp-val">
                        {country.subregion || country.region}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
