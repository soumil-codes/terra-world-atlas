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
  fastFeatures: CountryFeature[];
  featureBounds: Array<[[number, number], [number, number]]>;
  featureByCca3: Map<string, CountryFeature>;
  countryByFeatureIndex: Array<CountryData | undefined>;
} | null = null;

/**
 * Downsamples dense polygon rings for ultra-smooth 60fps interactive 3D globe rotation
 * while preserving microstates and small island polygons intact.
 */
function simplifyRing(ring: number[][], minStepDeg: number): number[][] {
  if (ring.length <= 24) return ring;
  const out: number[][] = [ring[0]];
  let lastLon = ring[0][0];
  let lastLat = ring[0][1];
  const threshSq = minStepDeg * minStepDeg;

  for (let i = 1; i < ring.length - 1; i++) {
    const pt = ring[i];
    const dLon = pt[0] - lastLon;
    const dLat = pt[1] - lastLat;
    if (dLon * dLon + dLat * dLat >= threshSq) {
      out.push(pt);
      lastLon = pt[0];
      lastLat = pt[1];
    }
  }
  out.push(ring[ring.length - 1]);
  return out.length >= 4 ? out : ring;
}

function simplifyFeature(feat: CountryFeature, minStepDeg = 0.42): CountryFeature {
  const geom = feat.geometry;
  if (!geom) return feat;

  if (geom.type === 'Polygon') {
    return {
      ...feat,
      geometry: {
        type: 'Polygon',
        coordinates: geom.coordinates.map((r) => simplifyRing(r, minStepDeg)),
      },
    };
  }
  if (geom.type === 'MultiPolygon') {
    return {
      ...feat,
      geometry: {
        type: 'MultiPolygon',
        coordinates: geom.coordinates.map((poly) =>
          poly.map((r) => simplifyRing(r, minStepDeg))
        ),
      },
    };
  }
  return feat;
}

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
  const fastList: CountryFeature[] = [];
  const boundsList: Array<[[number, number], [number, number]]> = [];
  const byCca3 = new Map<string, CountryFeature>();
  const resolvedList: Array<CountryData | undefined> = [];

  for (const f of list) {
    const resolved = resolveFeatureCountry(f.id, f.properties?.name);
    resolvedList.push(resolved);
    fastList.push(simplifyFeature(f, 0.42));
    boundsList.push(d3.geoBounds(f));
    if (resolved) {
      const existing = byCca3.get(resolved.cca3);
      if (!existing || d3.geoArea(f) > d3.geoArea(existing)) {
        byCca3.set(resolved.cca3, f);
      }
    }
  }

  cachedWorldData = {
    features: list,
    fastFeatures: fastList,
    featureBounds: boundsList,
    featureByCca3: byCca3,
    countryByFeatureIndex: resolvedList,
  };
  return cachedWorldData;
}
