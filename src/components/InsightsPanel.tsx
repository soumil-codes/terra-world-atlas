import React, { useMemo, useState } from 'react';
import { BarChart3, Globe, Layers, Maximize2, Users } from 'lucide-react';
import type { CountryData, RegionFilter } from '../types/country';
import {
  COUNTRIES,
  formatArea,
  formatCompactNumber,
} from '../utils/countryUtils';
import { getAdmin1RegionCount } from '../utils/regionFacts';

interface InsightsPanelProps {
  onSelectCountry: (country: CountryData) => void;
}

type InsightMetric =
  | 'population'
  | 'area'
  | 'density'
  | 'borders'
  | 'subdivisions';

const REGIONS: RegionFilter[] = [
  'All',
  'Asia',
  'Europe',
  'Americas',
  'Africa',
  'Oceania',
];

const METRICS: Array<{
  id: InsightMetric;
  label: string;
  icon: React.FC<{ size?: number }>;
}> = [
  { id: 'population', label: 'Population', icon: Users },
  { id: 'area', label: 'Area', icon: Maximize2 },
  { id: 'density', label: 'Density', icon: BarChart3 },
  { id: 'borders', label: 'Borders', icon: Globe },
  { id: 'subdivisions', label: 'Regions', icon: Layers },
];

export const InsightsPanel: React.FC<InsightsPanelProps> = ({
  onSelectCountry,
}) => {
  const [region, setRegion] = useState<RegionFilter>('All');
  const [metric, setMetric] = useState<InsightMetric>('population');

  const pool = useMemo(() => {
    return COUNTRIES.filter((c) => {
      if (region !== 'All' && c.region !== region) return false;
      return c.independent;
    });
  }, [region]);

  const summary = useMemo(() => {
    let pop = 0;
    let area = 0;
    for (const c of pool) {
      pop += c.population ?? 0;
      area += c.area || 0;
    }
    return {
      count: pool.length,
      pop,
      area,
    };
  }, [pool]);

  const ranked = useMemo(() => {
    const withValue = pool.map((c) => {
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
        formatted = val > 0 ? `${Math.round(val).toLocaleString('en-US')} / km²` : '—';
      } else if (metric === 'borders') {
        val = c.borders.length;
        formatted = `${val} ${val === 1 ? 'border' : 'borders'}`;
      } else if (metric === 'subdivisions') {
        val = getAdmin1RegionCount(c.cca3);
        formatted = `${val} parts`;
      }
      return { country: c, val, formatted };
    });

    const sorted = withValue
      .filter((item) => item.val > 0)
      .sort((a, b) => b.val - a.val)
      .slice(0, 15);

    const topVal = sorted[0]?.val || 1;
    return sorted.map((item) => ({
      ...item,
      pct: Math.max(5, Math.round((item.val / topVal) * 100)),
    }));
  }, [pool, metric]);

  return (
    <aside className="country-panel insights-panel" aria-label="Global Insights">
      <div className="panel-header">
        <div>
          <div className="panel-region-line">
            <span>Global Insights</span>
            <span className="dot-sep">·</span>
            <span>{region === 'All' ? 'Worldwide' : region}</span>
          </div>
          <h1 className="compare-title">World Rankings & Records</h1>
          <p className="panel-subtitle">
            Click any nation to inspect it in the Atlas.
          </p>
        </div>
      </div>

      <div className="region-tabs challenge-region-tabs" role="tablist" aria-label="Insights region filter">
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

      <div className="insights-summary-strip">
        <div className="insight-mini">
          <span className="insight-mini-val">{summary.count}</span>
          <span className="insight-mini-lbl">Nations</span>
        </div>
        <div className="insight-mini">
          <span className="insight-mini-val">
            {formatCompactNumber(summary.pop)}
          </span>
          <span className="insight-mini-lbl">Population</span>
        </div>
        <div className="insight-mini">
          <span className="insight-mini-val">
            {formatCompactNumber(summary.area)} km²
          </span>
          <span className="insight-mini-lbl">Total Area</span>
        </div>
      </div>

      <div className="insights-metric-tabs" role="tablist" aria-label="Ranking metric">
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

      <div className="insights-list">
        {ranked.map((item, idx) => (
          <button
            key={item.country.cca3}
            type="button"
            className="insight-row"
            onClick={() => onSelectCountry(item.country)}
          >
            <span className="insight-rank">{idx + 1}</span>
            <span
              className={`fi fi-${item.country.cca2.toLowerCase()} result-flag`}
              aria-hidden="true"
            />
            <div className="insight-row-body">
              <div className="insight-row-top">
                <span className="insight-row-name">{item.country.name}</span>
                <span className="insight-row-val">{item.formatted}</span>
              </div>
              <div className="cmp-bar-track">
                <div
                  className="cmp-bar-fill"
                  style={{ width: `${item.pct}%` }}
                />
              </div>
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
};
