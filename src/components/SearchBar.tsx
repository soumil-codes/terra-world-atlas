import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Search, X } from 'lucide-react';
import type { CountryData, RegionFilter } from '../types/country';
import { searchCountries } from '../utils/countryUtils';
import { TerraLogo } from './TerraLogo';

interface SearchBarProps {
  selectedCountry: CountryData | null;
  onSelectCountry: (country: CountryData) => void;
  onClearSelection: () => void;
  onRandomCountry: () => void;
}

const REGIONS: RegionFilter[] = [
  'All',
  'Europe',
  'Asia',
  'Americas',
  'Africa',
  'Oceania',
];

export const SearchBar: React.FC<SearchBarProps> = ({
  selectedCountry,
  onSelectCountry,
  onClearSelection,
  onRandomCountry,
}) => {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<RegionFilter>('All');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    return searchCountries(query, region, 8);
  }, [query, region]);

  // Keep input synced when a country is chosen externally (e.g. map click / neighbor)
  useEffect(() => {
    if (selectedCountry) {
      setQuery(selectedCountry.name);
      setIsOpen(false);
    }
  }, [selectedCountry]);

  // Global "/" shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement !== inputRef.current &&
        !(document.activeElement instanceof HTMLInputElement) &&
        !(document.activeElement instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setIsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, region]);

  const handleSelect = (country: CountryData) => {
    onSelectCountry(country);
    setQuery(country.name);
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) handleSelect(target);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={wrapperRef} className="search-dock">
      <div className={`search-bar ${isOpen ? 'is-focused' : ''}`}>
        <div className="brand-mark" title="Terra World Atlas">
          <TerraLogo size={30} />
        </div>

        <div className="search-input-wrap">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            placeholder="Search country, capital, or ISO..."
            value={query}
            aria-label="Search country"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            onFocus={() => {
              setIsOpen(true);
              if (selectedCountry && query === selectedCountry.name) {
                inputRef.current?.select();
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
          />
        </div>

        <div className="search-actions">
          {query ? (
            <button
              type="button"
              className="icon-btn-subtle"
              title="Clear search"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                onClearSelection();
                setIsOpen(true);
                inputRef.current?.focus();
              }}
            >
              <X size={15} />
            </button>
          ) : (
            <kbd className="kbd-hint" aria-hidden="true">
              /
            </kbd>
          )}

          <span className="search-divider" aria-hidden="true" />

          <button
            type="button"
            className="icon-btn-subtle"
            title="Discover a random country"
            aria-label="Discover a random country"
            onClick={() => {
              onRandomCountry();
              setIsOpen(false);
            }}
          >
            <Dices size={16} />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="search-dropdown" role="listbox" aria-label="Country results">
          <div className="region-tabs" role="tablist" aria-label="Filter by region">
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={region === r}
                className={`region-pill ${region === r ? 'is-active' : ''}`}
                onClick={() => setRegion(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="results-list">
            {results.length === 0 ? (
              <div className="results-empty">
                No matching countries found{region !== 'All' ? ` in ${region}` : ''}.
              </div>
            ) : (
              results.map((country, idx) => {
                const isActive = idx === activeIndex;
                const isSelected = selectedCountry?.cca3 === country.cca3;
                return (
                  <button
                    key={country.cca3}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`result-row ${isActive ? 'is-active' : ''} ${
                      isSelected ? 'is-selected' : ''
                    }`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(country)}
                  >
                    <span
                      className={`fi fi-${country.cca2.toLowerCase()} result-flag`}
                      aria-hidden="true"
                    />
                    <div className="result-meta">
                      <span className="result-name">{country.name}</span>
                      <span className="result-sub">
                        {country.capital[0] ? `${country.capital[0]} · ` : ''}
                        {country.subregion || country.region}
                      </span>
                    </div>
                    <span className="result-code">{country.cca3}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
