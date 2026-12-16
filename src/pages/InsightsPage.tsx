import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownUp,
  ArrowUpRight,
  BarChart3,
  Check,
  Clock,
  Compass,
  Globe2,
  Layers,
  Maximize2,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAtlas } from '../context/AtlasContext';
import type { CountryData, RegionFilter } from '../types/country';
import {
  COUNTRIES,
  formatArea,
  formatCompactNumber,
  formatDensity,
} from '../utils/countryUtils';
import { getAdmin1RegionCount } from '../utils/regionFacts';

type InsightMetric =
  | 'population'
  | 'area'
  | 'density'
  | 'borders'
  | 'subdivisions'
  | 'timezones';

const REGIONS: RegionFilter[] = [
  'All',
  'Asia',
  'Europe',
  'Americas',
  'Africa',
  'Oceania',
];

const CONTINENTS: Array<Exclude<RegionFilter, 'All'>> = [
  'Asia',
  'Africa',
  'Europe',
  'Americas',
  'Oceania',
];

const CONTINENT_COLORS: Record<Exclude<RegionFilter, 'All'>, string> = {
  Asia: '#2563eb',
  Africa: '#059669',
  Europe: '#7c3aed',
  Americas: '#d97706',
  Oceania: '#0891b2',
};

const METRICS: Array<{
  id: InsightMetric;
  label: string;
  icon: React.FC<{ size?: number }>;
}> = [
  { id: 'population', label: 'Population', icon: Users },
  { id: 'area', label: 'Land Area', icon: Maximize2 },
  { id: 'density', label: 'Pop. Density', icon: BarChart3 },
  { id: 'borders', label: 'Land Borders', icon: Globe2 },
  { id: 'subdivisions', label: 'Internal Regions', icon: Layers },
  { id: 'timezones', label: 'Timezones', icon: Clock },
];

const EARTH_LAND_AREA_KM2 = 148_940_000;

export const InsightsPage: React.FC = () => {
  const navigate = useNavigate();
  const { selectCountry, addCompareCountry, comparedCountries } = useAtlas();

  const [region, setRegion] = useState<RegionFilter>('All');
  const [metric, setMetric] = useState<InsightMetric>('population');
  const [descending, setDescending] = useState(true);
  const [search, setSearch] = useState('');
  const [includeTerritories, setIncludeTerritories] = useState(false);

  const comparedSet = useMemo(
    () => new Set(comparedCountries.map((c) => c.cca3)),
    [comparedCountries]
  );

  const pool = useMemo(() => {
    return COUNTRIES.filter((c) => {
      if (!includeTerritories && !c.independent) return false;
      if (region !== 'All' && c.region !== region) return false;
      return true;
    });
  }, [region, includeTerritories]);

  const kpis = useMemo(() => {
    let pop = 0;
    let area = 0;
    let landlocked = 0;
    let unMembers = 0;
    let totalAdmin1 = 0;
    const langSet = new Set<string>();
    const currSet = new Set<string>();

    for (const c of pool) {
      pop += c.population ?? 0;
      area += c.area || 0;
      if (c.landlocked) landlocked += 1;
      if (c.unMember) unMembers += 1;
      totalAdmin1 += getAdmin1RegionCount(c.cca3);
      for (const l of c.languages) langSet.add(l);
      for (const cur of c.currencies) currSet.add(cur.code);
    }

    const landPct = Math.min(100, (area / EARTH_LAND_AREA_KM2) * 100);
    return {
      count: pool.length,
      pop,
      area,
      landPct: landPct.toFixed(1),
      landlocked,
      unMembers,
      totalAdmin1,
      languagesCount: langSet.size,
      currenciesCount: currSet.size,
    };
  }, [pool]);

  const continentStats = useMemo(() => {
    const base = COUNTRIES.filter((c) => includeTerritories || c.independent);
    const totalPop = base.reduce((acc, c) => acc + (c.population ?? 0), 0) || 1;
    const totalArea = base.reduce((acc, c) => acc + (c.area || 0), 0) || 1;

    return CONTINENTS.map((cont) => {
      const list = base.filter((c) => c.region === cont);
      const pop = list.reduce((acc, c) => acc + (c.population ?? 0), 0);
      const area = list.reduce((acc, c) => acc + (c.area || 0), 0);
      return {
        name: cont,
        count: list.length,
        pop,
        area,
        popShare: Math.round((pop / totalPop) * 100),
        areaShare: Math.round((area / totalArea) * 100),
        color: CONTINENT_COLORS[cont],
      };
    });
  }, [includeTerritories]);

  // 4 spotlight records for the selected region/pool
  const spotlights = useMemo(() => {
    const byPop = pool
      .filter((c) => (c.population ?? 0) > 0)
      .slice()
      .sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
    const byArea = pool.slice().sort((a, b) => b.area - a.area);
    const byDensity = pool
      .filter((c) => c.population && c.area > 0)
      .slice()
      .sort((a, b) => (b.population! / b.area) - (a.population! / a.area));
    const byBorders = pool.slice().sort((a, b) => b.borders.length - a.borders.length);

    return [
      byPop[0] && {
        label: 'Most Populous',
        country: byPop[0],
        stat: formatCompactNumber(byPop[0].population),
      },
      byArea[0] && {
        label: 'Largest by Area',
        country: byArea[0],
        stat: formatArea(byArea[0].area),
      },
      byDensity[0] && {
        label: 'Highest Density',
        country: byDensity[0],
        stat: formatDensity(byDensity[0].population, byDensity[0].area) ?? '—',
      },
      byBorders[0] && {
        label: 'Most Land Borders',
        country: byBorders[0],
        stat: `${byBorders[0].borders.length} neighbors`,
      },
    ].filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [pool]);

  const ranked = useMemo(() => {
    const q = search.trim().toLowerCase();
    const withVal = pool
      .map((c) => {
        let val = 0;
        let formatted = '—';
        if (metric === 'population') {
          val = c.population ?? 0;
          formatted = formatCompactNumber(c.population);
        } else if (metric === 'area') {
          val = c.area || 0;
          formatted = formatArea(c.area);
        } else if (metric === 'density') {
          val = c.population && c.area > 0 ? c.population / c.area : 0;
          formatted =
            val > 0 ? `${Math.round(val).toLocaleString('en-US')} / km²` : '—';
        } else if (metric === 'borders') {
          val = c.borders.length;
          formatted = `${val} ${val === 1 ? 'border' : 'borders'}`;
        } else if (metric === 'subdivisions') {
          val = getAdmin1RegionCount(c.cca3);
          formatted = `${val} parts`;
        } else if (metric === 'timezones') {
          val = c.timezones.length;
          formatted = `${val} ${val === 1 ? 'zone' : 'zones'}`;
        }
        return { country: c, val, formatted };
      })
      .filter((item) => {
        if (metric === 'borders' || metric === 'subdivisions' || metric === 'density') {
          if (item.val <= 0) return false;
        } else if (item.val <= 0) {
          return false;
        }
        if (q) {
          return (
            item.country.name.toLowerCase().includes(q) ||
            (item.country.capital[0]?.toLowerCase().includes(q) ?? false) ||
            item.country.cca3.toLowerCase().includes(q)
          );
        }
        return true;
      });

    withVal.sort((a, b) => (descending ? b.val - a.val : a.val - b.val));
    const sliced = withVal.slice(0, 30);
    const maxVal = Math.max(1, ...sliced.map((x) => x.val));
    return sliced.map((item) => ({
      ...item,
      pct: Math.max(4, Math.round((item.val / maxVal) * 100)),
    }));
  }, [pool, metric, descending, search]);

  const handleOpenInAtlas = (country: CountryData) => {
    selectCountry(country);
    navigate('/');
  };

  return (
    <div className="editorial-page" role="main" aria-label="Global Insights">
      <div className="editorial-container">
        <header className="editorial-hero">
          <div className="editorial-hero-left">
            <div className="panel-region-line">
              <span>Global Insights</span>
              <span className="dot-sep">·</span>
              <span>{region === 'All' ? 'Worldwide Snapshot' : region}</span>
            </div>
            <h1 className="editorial-title">World Statistics & Rankings</h1>
            <p className="editorial-lead">
              Explore population distribution, landmass records, regional subdivisions,
              and compare nations directly from the dataset.
            </p>
          </div>

          <div className="editorial-hero-controls">
            <div className="region-tabs editorial-region-pills" role="tablist" aria-label="Region filter">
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
            <label className="territory-toggle">
              <input
                type="checkbox"
                checked={includeTerritories}
                onChange={(e) => setIncludeTerritories(e.target.checked)}
              />
              <span>Include non-sovereign territories</span>
            </label>
          </div>
        </header>

        {/* 4 Global KPI Cards */}
        <section className="kpi-grid" aria-label="Key global metrics">
          <div className="kpi-card">
            <div className="stat-label">
              <Globe2 size={13} />
              <span>Countries & Entities</span>
            </div>
            <div className="kpi-value">{kpis.count}</div>
            <div className="kpi-sub">
              {kpis.unMembers} UN members · {kpis.landlocked} landlocked
            </div>
          </div>

          <div className="kpi-card">
            <div className="stat-label">
              <Users size={13} />
              <span>Total Population</span>
            </div>
            <div className="kpi-value">{formatCompactNumber(kpis.pop)}</div>
            <div className="kpi-sub">
              {kpis.pop.toLocaleString('en-US')} people (2025 WB)
            </div>
          </div>

          <div className="kpi-card">
            <div className="stat-label">
              <Maximize2 size={13} />
              <span>Combined Land Area</span>
            </div>
            <div className="kpi-value">{formatCompactNumber(kpis.area)} km²</div>
            <div className="kpi-sub">{kpis.landPct}% of Earth's land surface</div>
          </div>

          <div className="kpi-card">
            <div className="stat-label">
              <Layers size={13} />
              <span>Diversity & Regions</span>
            </div>
            <div className="kpi-value">{kpis.totalAdmin1.toLocaleString('en-US')}</div>
            <div className="kpi-sub">
              Admin-1 parts · {kpis.languagesCount} languages · {kpis.currenciesCount} currencies
            </div>
          </div>
        </section>

        {/* Continent Breakdown + Records Spotlight */}
        <section className="insights-two-col">
          <div className="editorial-card">
            <div className="card-head-row">
              <div>
                <h2 className="card-heading">Continental Share</h2>
                <p className="card-sub">
                  Population share by continent (click a bar to filter)
                </p>
              </div>
              <BarChart3 size={16} className="card-head-icon" />
            </div>

            <div className="continent-bars">
              {continentStats.map((item) => {
                const isSelected = region === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    className={`continent-bar-row ${isSelected ? 'is-active' : ''}`}
                    onClick={() =>
                      setRegion((prev) => (prev === item.name ? 'All' : item.name))
                    }
                  >
                    <div className="continent-bar-meta">
                      <span className="continent-name">
                        <span
                          className="compare-color-dot"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name} ({item.count})
                      </span>
                      <span className="continent-values">
                        {formatCompactNumber(item.pop)} ({item.popShare}%) · Area{' '}
                        {item.areaShare}%
                      </span>
                    </div>
                    <div className="cmp-bar-track is-tall">
                      <div
                        className="cmp-bar-fill"
                        style={{
                          width: `${Math.max(2, item.popShare)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="editorial-card">
            <div className="card-head-row">
              <div>
                <h2 className="card-heading">Record Holders</h2>
                <p className="card-sub">
                  Standouts in {region === 'All' ? 'the world' : region}
                </p>
              </div>
              <Sparkles size={16} className="card-head-icon" />
            </div>

            <div className="spotlight-grid">
              {spotlights.map((spot) => (
                <button
                  key={spot.label}
                  type="button"
                  className="spotlight-item"
                  onClick={() => handleOpenInAtlas(spot.country)}
                >
                  <span className="spotlight-lbl">{spot.label}</span>
                  <div className="spotlight-country">
                    <span
                      className={`fi fi-${spot.country.cca2.toLowerCase()} result-flag`}
                      aria-hidden="true"
                    />
                    <span className="spotlight-name">{spot.country.name}</span>
                  </div>
                  <span className="spotlight-stat">{spot.stat}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Full Interactive Leaderboard Table */}
        <section className="editorial-card leaderboard-card">
          <div className="leaderboard-toolbar">
            <div className="insights-metric-tabs" role="tablist" aria-label="Leaderboard metric">
              {METRICS.map((m) => {
                const Icon = m.icon;
                const active = metric === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`metric-chip ${active ? 'is-active' : ''}`}
                    onClick={() => setMetric(m.id)}
                  >
                    <Icon size={12} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="leaderboard-actions">
              <div className="region-filter-box is-compact">
                <Search size={14} className="search-icon" aria-hidden="true" />
                <input
                  type="text"
                  className="region-filter-input"
                  placeholder="Filter countries..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Filter ranked countries"
                />
                {search && (
                  <button
                    type="button"
                    className="icon-btn-subtle"
                    aria-label="Clear filter"
                    onClick={() => setSearch('')}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <button
                type="button"
                className="subnav-back"
                onClick={() => setDescending((d) => !d)}
              >
                <ArrowDownUp size={13} />
                <span>{descending ? 'Highest First' : 'Lowest First'}</span>
              </button>
            </div>
          </div>

          <div className="leaderboard-table">
            {ranked.length === 0 ? (
              <div className="results-empty">No matching countries found.</div>
            ) : (
              ranked.map((item, idx) => {
                const isCompared = comparedSet.has(item.country.cca3);
                return (
                  <div key={item.country.cca3} className="leaderboard-row">
                    <span className="lb-rank">{idx + 1}</span>
                    <button
                      type="button"
                      className="lb-country-btn"
                      onClick={() => handleOpenInAtlas(item.country)}
                    >
                      <span
                        className={`fi fi-${item.country.cca2.toLowerCase()} result-flag`}
                        aria-hidden="true"
                      />
                      <div className="lb-names">
                        <span className="lb-name">{item.country.name}</span>
                        <span className="lb-sub">
                          {item.country.capital[0] ? `${item.country.capital[0]} · ` : ''}
                          {item.country.subregion || item.country.region}
                        </span>
                      </div>
                    </button>

                    <div className="lb-bar-cell">
                      <div className="lb-val-row">
                        <span className="lb-val">{item.formatted}</span>
                      </div>
                      <div className="cmp-bar-track">
                        <div
                          className="cmp-bar-fill"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="lb-row-actions">
                      <button
                        type="button"
                        className={`lb-action-pill ${isCompared ? 'is-added' : ''}`}
                        disabled={isCompared || comparedCountries.length >= 5}
                        onClick={() => addCompareCountry(item.country)}
                        title={
                          isCompared
                            ? 'Already in Compare'
                            : 'Add to Compare Mode'
                        }
                      >
                        {isCompared ? <Check size={12} /> : <Plus size={12} />}
                        <span>{isCompared ? 'Compared' : 'Compare'}</span>
                      </button>

                      <button
                        type="button"
                        className="lb-action-pill is-primary"
                        onClick={() => handleOpenInAtlas(item.country)}
                        title="Inspect on World Map"
                      >
                        <Compass size={12} />
                        <span>Atlas</span>
                        <ArrowUpRight size={11} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
