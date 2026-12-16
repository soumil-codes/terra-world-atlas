import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Coins,
  Compass,
  Globe,
  Languages,
  Layers,
  LocateFixed,
  MapPin,
  Maximize2,
  Phone,
  Users,
  X,
} from 'lucide-react';
import type { CountryData } from '../types/country';
import {
  COUNTRIES_BY_CCA3,
  formatArea,
  formatCompactNumber,
  formatCoordinates,
  formatDensity,
  getLocalTimeInfo,
} from '../utils/countryUtils';
import { getAdmin1RegionCount } from '../utils/regionFacts';

interface CountryPanelProps {
  country: CountryData;
  advancedMode: boolean;
  onClose: () => void;
  onRecenter: () => void;
  onSelectCountry: (country: CountryData) => void;
  onEnterDetailMode: () => void;
}

const summaryCache = new Map<string, string | null>();

export const CountryPanel: React.FC<CountryPanelProps> = ({
  country,
  advancedMode,
  onClose,
  onRecenter,
  onSelectCountry,
  onEnterDetailMode,
}) => {
  const [summary, setSummary] = useState<string | null>(() =>
    summaryCache.get(country.cca3) ?? null
  );
  const [, setTick] = useState(0);

  // Refresh live local clock every 15s
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Optional crisp 2-sentence editorial summary from Wikipedia REST API
  useEffect(() => {
    if (summaryCache.has(country.cca3)) {
      setSummary(summaryCache.get(country.cca3) ?? null);
      return;
    }

    setSummary(null);
    const controller = new AbortController();
    const title = encodeURIComponent(country.name.replace(/ /g, '_'));

    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || data.type === 'disambiguation' || !data.extract) {
          summaryCache.set(country.cca3, null);
          return;
        }
        // Keep only the first 2 sentences for clean scannability
        const sentences = String(data.extract).match(/[^.!?]+[.!?]+/g);
        const brief = sentences ? sentences.slice(0, 2).join(' ').trim() : data.extract;
        summaryCache.set(country.cca3, brief);
        setSummary(brief);
      })
      .catch(() => {
        // Silent fallback when offline
      });

    return () => controller.abort();
  }, [country.cca3, country.name]);

  const localTime = getLocalTimeInfo(country.timezones);
  const density = formatDensity(country.population, country.area);
  const primaryCurrency = country.currencies[0];
  const regionCount = getAdmin1RegionCount(country.cca3);
  const neighbors = country.borders
    .map((code) => COUNTRIES_BY_CCA3.get(code))
    .filter((c): c is CountryData => Boolean(c));

  const subtitle = [
    country.nativeName,
    country.officialName !== country.name ? country.officialName : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <aside className="country-panel" aria-label={`Information about ${country.name}`}>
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
              <span>{country.region || 'Territory'}</span>
              {country.subregion && (
                <>
                  <span className="dot-sep">·</span>
                  <span>{country.subregion}</span>
                </>
              )}
            </div>
            <h1 className="panel-name">{country.name}</h1>
            {subtitle && <p className="panel-subtitle">{subtitle}</p>}
          </div>
        </div>

        <div className="panel-header-actions">
          <button
            type="button"
            className="panel-icon-btn"
            title="Center map on country"
            aria-label="Center map on country"
            onClick={onRecenter}
          >
            <LocateFixed size={15} />
          </button>
          <button
            type="button"
            className="panel-icon-btn"
            title="Close panel"
            aria-label="Close panel"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {localTime && (
        <div className="time-strip">
          <div className="time-strip-left">
            <Clock size={14} className="time-icon" />
            <span className="time-value">{localTime.time}</span>
            <span className="time-date">{localTime.date}</span>
          </div>
          <span className="time-offset">{localTime.offset}</span>
        </div>
      )}

      {summary && <p className="panel-summary">{summary}</p>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            <MapPin size={13} />
            <span>Capital</span>
          </div>
          <div className="stat-value">
            {country.capital.length ? country.capital.join(', ') : '—'}
          </div>
          {country.demonym && <div className="stat-sub">Demonym: {country.demonym}</div>}
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <Users size={13} />
            <span>Population</span>
          </div>
          <div className="stat-value">{formatCompactNumber(country.population)}</div>
          {country.population !== null && (
            <div className="stat-sub">
              {country.population.toLocaleString('en-US')}
              {country.populationYear ? ` (${country.populationYear})` : ''}
            </div>
          )}
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <Maximize2 size={13} />
            <span>Area</span>
          </div>
          <div className="stat-value">{formatArea(country.area)}</div>
          {density && <div className="stat-sub">Density: {density}</div>}
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <Coins size={13} />
            <span>Currency</span>
          </div>
          <div className="stat-value">
            {primaryCurrency ? primaryCurrency.name : '—'}
          </div>
          {primaryCurrency && (
            <div className="stat-sub">
              {primaryCurrency.code}
              {primaryCurrency.symbol ? ` (${primaryCurrency.symbol})` : ''}
              {country.currencies.length > 1 ? ` +${country.currencies.length - 1}` : ''}
            </div>
          )}
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <Languages size={13} />
            <span>Languages</span>
          </div>
          <div className="stat-value">
            {country.languages.length
              ? country.languages.slice(0, 3).join(', ')
              : '—'}
          </div>
          {country.languages.length > 3 && (
            <div className="stat-sub">+{country.languages.length - 3} more</div>
          )}
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <Phone size={13} />
            <span>Dial & Domain</span>
          </div>
          <div className="stat-value">
            {country.callingCode || '—'}
            {country.tld[0] ? ` · ${country.tld[0]}` : ''}
          </div>
          <div className="stat-sub">ISO: {country.cca2} / {country.cca3}</div>
        </div>
      </div>

      <div className="neighbors-section">
        <div className="section-label">
          <Globe size={13} />
          <span>
            {neighbors.length > 0
              ? `Bordering Countries (${neighbors.length})`
              : 'Borders'}
          </span>
        </div>

        {neighbors.length > 0 ? (
          <div className="neighbor-pills">
            {neighbors.map((neighbor) => (
              <button
                key={neighbor.cca3}
                type="button"
                className="neighbor-pill"
                onClick={() => onSelectCountry(neighbor)}
              >
                <span
                  className={`fi fi-${neighbor.cca2.toLowerCase()} neighbor-flag`}
                  aria-hidden="true"
                />
                <span>{neighbor.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="no-neighbors">
            No land borders{country.landlocked ? '' : ' · Island / Maritime territory'}
          </p>
        )}
      </div>

      {advancedMode && regionCount > 0 && (
        <button
          type="button"
          className="explore-regions-cta"
          onClick={onEnterDetailMode}
        >
          <div className="explore-cta-left">
            <Layers size={15} />
            <div>
              <span className="explore-cta-title">
                Explore {regionCount} internal {regionCount === 1 ? 'region' : 'regions'}
              </span>
              <span className="explore-cta-sub">
                Or double-tap {country.name} on the map
              </span>
            </div>
          </div>
          <ArrowRight size={15} className="explore-cta-arrow" />
        </button>
      )}

      <div className="panel-footer">
        <span className="footer-coord">
          <Compass size={12} />
          {formatCoordinates(country.latlng)}
        </span>
        <div className="footer-badges">
          {country.unMember && <span className="meta-badge">UN Member</span>}
          {country.landlocked && <span className="meta-badge">Landlocked</span>}
        </div>
      </div>
    </aside>
  );
};
