import countriesRaw from '../data/countries.json';
import type { CountryData, RegionFilter } from '../types/country';

export const COUNTRIES: CountryData[] = (countriesRaw as CountryData[])
  .slice()
  .sort((a, b) => a.name.localeCompare(b.name));

export const COUNTRIES_BY_CCA3 = new Map<string, CountryData>(
  COUNTRIES.map((c) => [c.cca3, c])
);

export const COUNTRIES_BY_CCN3 = new Map<string, CountryData>(
  COUNTRIES.filter((c) => c.ccn3).map((c) => [c.ccn3 as string, c])
);

const TOPO_NAME_FALLBACK: Record<string, string> = {
  Kosovo: 'XKX',
};

const ALIAS_MAP: Record<string, string[]> = {
  USA: ['america', 'us', 'united states'],
  GBR: ['uk', 'britain', 'great britain', 'england'],
  ARE: ['uae', 'emirates'],
  KOR: ['south korea'],
  PRK: ['north korea'],
  RUS: ['russia'],
  TUR: ['turkey', 'türkiye'],
  CZE: ['czech republic', 'czechia'],
  NLD: ['holland', 'netherlands'],
};

/**
 * Resolves a TopoJSON country feature to its CountryData record.
 */
export function resolveFeatureCountry(
  featureId: string | number | undefined,
  featureName?: string
): CountryData | undefined {
  if (featureId !== undefined && featureId !== null) {
    const padded = String(featureId).padStart(3, '0');
    const byId = COUNTRIES_BY_CCN3.get(padded);
    if (byId) return byId;
  }
  if (featureName && TOPO_NAME_FALLBACK[featureName]) {
    return COUNTRIES_BY_CCA3.get(TOPO_NAME_FALLBACK[featureName]);
  }
  return undefined;
}

/**
 * Ranks and filters countries for the search dropdown.
 */
export function searchCountries(
  query: string,
  region: RegionFilter = 'All',
  limit = 10
): CountryData[] {
  const q = query.trim().toLowerCase();
  const pool =
    region === 'All'
      ? COUNTRIES
      : COUNTRIES.filter((c) => c.region === region);

  if (!q) {
    // Show well-known / populous countries first when browsing with empty query
    return pool
      .slice()
      .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
      .slice(0, limit);
  }

  const scored: Array<{ country: CountryData; score: number }> = [];

  for (const country of pool) {
    const name = country.name.toLowerCase();
    const official = country.officialName.toLowerCase();
    const cca2 = country.cca2.toLowerCase();
    const cca3 = country.cca3.toLowerCase();
    const capital = country.capital.join(' ').toLowerCase();
    const native = country.nativeName?.toLowerCase() ?? '';
    const alts = country.altSpellings.map((s) => s.toLowerCase());
    const extraAliases = ALIAS_MAP[country.cca3] ?? [];

    let score = 0;

    if (name === q || cca2 === q || cca3 === q) {
      score = 100;
    } else if (extraAliases.some((a) => a === q)) {
      score = 95;
    } else if (name.startsWith(q)) {
      score = 85;
    } else if (capital.startsWith(q)) {
      score = 72;
    } else if (
      alts.some((a) => a.startsWith(q)) ||
      extraAliases.some((a) => a.startsWith(q))
    ) {
      score = 68;
    } else if (name.includes(q)) {
      score = 55;
    } else if (official.includes(q) || native.includes(q)) {
      score = 45;
    } else if (capital.includes(q)) {
      score = 40;
    } else if (
      alts.some((a) => a.includes(q)) ||
      extraAliases.some((a) => a.includes(q))
    ) {
      score = 32;
    }

    if (score > 0) {
      // Slight tiebreaker toward more populous countries for short queries
      const popBoost = country.population
        ? Math.min(5, Math.log10(country.population + 1) * 0.4)
        : 0;
      scored.push({ country, score: score + popBoost });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.country.name.localeCompare(b.country.name))
    .slice(0, limit)
    .map((entry) => entry.country);
}

export function formatCompactNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString('en-US');
}

export function formatArea(area: number): string {
  if (!area) return '—';
  return `${Math.round(area).toLocaleString('en-US')} km²`;
}

export function formatDensity(population: number | null, area: number): string | null {
  if (!population || !area || area <= 0) return null;
  const density = population / area;
  if (density < 1) return `${density.toFixed(1)} / km²`;
  return `${Math.round(density).toLocaleString('en-US')} / km²`;
}

export function formatCoordinates([lat, lng]: [number, number]): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(1)}° ${latDir}, ${Math.abs(lng).toFixed(1)}° ${lngDir}`;
}

export function getLocalTimeInfo(timezones: string[]): {
  time: string;
  date: string;
  offset: string;
  zone: string;
} | null {
  if (!timezones.length) return null;
  // Prefer a prominent capital/representative timezone if multiple
  const zone = timezones[0];
  try {
    const now = new Date();
    const time = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(now);
    const date = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(now);
    const offsetParts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      timeZoneName: 'shortOffset',
    }).formatToParts(now);
    const offset =
      offsetParts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    return { time, date, offset, zone };
  } catch {
    return null;
  }
}
