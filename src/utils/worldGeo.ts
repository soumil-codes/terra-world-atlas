import * as d3 from 'd3';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-50m.json';
import type { CountryData } from '../types/country';
import { resolveFeatureCountry } from './countryUtils';

export interface CountryFeature extends GeoJSON.Feature<GeoJSON.Geometry> {
  id?: string | number;
  properties: {
    name?: string;
  };
}

let cachedWorldData: {
  features: CountryFeature[];
  featureByCca3: Map<string, CountryFeature>;
  countryByFeatureIndex: Array<CountryData | undefined>;
} | null = null;

/**
 * Decodes world-atlas/countries-50m.json once at module scope and caches feature lookups.
 */
export function getWorldGeoData() {
  if (cachedWorldData) return cachedWorldData;

  const topology = worldAtlas as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const fc = feature(topology, topology.objects.countries) as GeoJSON.FeatureCollection<
    GeoJSON.Geometry,
    { name?: string }
  >;

  const list = fc.features as CountryFeature[];
  const byCca3 = new Map<string, CountryFeature>();
  const resolvedList: Array<CountryData | undefined> = [];

  for (const f of list) {
    const resolved = resolveFeatureCountry(f.id, f.properties?.name);
    resolvedList.push(resolved);
    if (resolved) {
      const existing = byCca3.get(resolved.cca3);
      if (!existing || d3.geoArea(f) > d3.geoArea(existing)) {
        byCca3.set(resolved.cca3, f);
      }
    }
  }

  cachedWorldData = {
    features: list,
    featureByCca3: byCca3,
    countryByFeatureIndex: resolvedList,
  };
  return cachedWorldData;
}
