import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import admin1IndexRaw from '../data/admin1Index.json';
import curatedFactsRaw from '../data/curatedRegionFacts.json';
import type { Admin1RegionProperties, RegionInsight } from '../types/country';

export type Admin1Feature = GeoJSON.Feature<
  GeoJSON.Geometry,
  Admin1RegionProperties
>;

const ADMIN1_INDEX = admin1IndexRaw as Record<string, number>;
const CURATED_FACTS = curatedFactsRaw as Record<string, string>;

const admin1MapCache = new Map<string, Admin1Feature[]>();
const insightCache = new Map<string, RegionInsight>();

export function getAdmin1RegionCount(cca3: string): number {
  return ADMIN1_INDEX[cca3] ?? 0;
}

export function hasAdmin1Map(cca3: string): boolean {
  return getAdmin1RegionCount(cca3) > 0;
}

/**
 * Lazily fetches and decodes the Admin-1 TopoJSON subdivisions for a country.
 */
export async function fetchCountryAdmin1(
  cca3: string,
  signal?: AbortSignal
): Promise<Admin1Feature[]> {
  const cached = admin1MapCache.get(cca3);
  if (cached) return cached;

  const baseUrl = import.meta.env.BASE_URL || './';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const res = await fetch(`${normalizedBase}maps/admin1/${cca3}.topo.json`, { signal });
  if (!res.ok) {
    throw new Error(`Could not load regional map for ${cca3}`);
  }

  const topology = (await res.json()) as Topology<{
    regions: GeometryCollection<Admin1RegionProperties>;
  }>;

  const fc = feature(topology, topology.objects.regions) as GeoJSON.FeatureCollection<
    GeoJSON.Geometry,
    Admin1RegionProperties
  >;

  admin1MapCache.set(cca3, fc.features);
  return fc.features;
}

function parseWikidataQuantity(amount: unknown): number | null {
  if (typeof amount !== 'string' && typeof amount !== 'number') return null;
  const num = Number(amount);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function extractWikiTitleFromProp(wikipediaProp?: string): string | null {
  if (!wikipediaProp) return null;
  // Natural Earth stores either full URLs or "en:Title" / title strings
  try {
    if (wikipediaProp.startsWith('http')) {
      const url = new URL(wikipediaProp);
      const idx = url.pathname.indexOf('/wiki/');
      if (idx !== -1) {
        return decodeURIComponent(url.pathname.slice(idx + 6));
      }
    }
  } catch {
    // ignore malformed URL
  }
  return wikipediaProp.replace(/^en:/i, '');
}

/**
 * Fetches rich factual insights for a specific subdivision via Wikidata + Wikipedia.
 */
export async function fetchRegionInsight(
  region: Admin1RegionProperties,
  countryName: string,
  signal?: AbortSignal
): Promise<RegionInsight> {
  const cacheKey = `${countryName}::${region.id}`;
  const cached = insightCache.get(cacheKey);
  if (cached) return cached;

  const didYouKnow = region.wikidataId
    ? CURATED_FACTS[region.wikidataId] ?? null
    : null;

  let description: string | null = null;
  let summary: string | null = null;
  let capital: string | null = null;
  let population: number | null = null;
  let areaKm2: number | null = null;
  let wikipediaUrl: string | null = null;
  let wikiTitle: string | null = extractWikiTitleFromProp(region.wikipedia);

  try {
    if (region.wikidataId) {
      const wdUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
        region.wikidataId
      )}&props=sitelinks|descriptions|claims&languages=en&sitefilter=enwiki&format=json&origin=*`;
      const wdRes = await fetch(wdUrl, { signal });
      if (wdRes.ok) {
        const wdJson = await wdRes.json();
        const entity = wdJson?.entities?.[region.wikidataId];
        if (entity) {
          description = entity.descriptions?.en?.value ?? null;
          wikiTitle =
            entity.sitelinks?.enwiki?.title ?? wikiTitle;

          // Latest population claim (P1082)
          const popClaims = entity.claims?.P1082;
          if (Array.isArray(popClaims) && popClaims.length > 0) {
            const latest =
              popClaims.find((c: { rank?: string }) => c.rank === 'preferred') ??
              popClaims[popClaims.length - 1];
            population = parseWikidataQuantity(
              latest?.mainsnak?.datavalue?.value?.amount
            );
          }

          // Area claim (P2046) in square kilometers
          const areaClaims = entity.claims?.P2046;
          if (Array.isArray(areaClaims) && areaClaims.length > 0) {
            const areaClaim =
              areaClaims.find((c: { rank?: string }) => c.rank === 'preferred') ??
              areaClaims[0];
            areaKm2 = parseWikidataQuantity(
              areaClaim?.mainsnak?.datavalue?.value?.amount
            );
          }

          // Capital / administrative center (P36)
          const capClaims = entity.claims?.P36;
          if (Array.isArray(capClaims) && capClaims.length > 0) {
            const capClaim =
              capClaims.find((c: { rank?: string }) => c.rank === 'preferred') ??
              capClaims[0];
            const capId = capClaim?.mainsnak?.datavalue?.value?.id;
            if (typeof capId === 'string') {
              const capRes = await fetch(
                `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
                  capId
                )}&props=labels&languages=en&format=json&origin=*`,
                { signal }
              );
              if (capRes.ok) {
                const capJson = await capRes.json();
                capital = capJson?.entities?.[capId]?.labels?.en?.value ?? null;
              }
            }
          }
        }
      }
    }

    // Fetch Wikipedia REST summary using resolved article title or fallback
    const candidates = [
      wikiTitle,
      `${region.name} ${region.type}`,
      `${region.name}, ${countryName}`,
      region.name,
    ].filter((v): v is string => Boolean(v));

    for (const title of candidates) {
      if (signal?.aborted) break;
      const slug = encodeURIComponent(title.replace(/ /g, '_'));
      const wikiRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
        { signal }
      );
      if (!wikiRes.ok) continue;
      const wikiData = await wikiRes.json();
      if (
        wikiData &&
        wikiData.type !== 'disambiguation' &&
        typeof wikiData.extract === 'string' &&
        wikiData.extract.trim().length > 0
      ) {
        const sentences = wikiData.extract.match(/[^.!?]+[.!?]+/g);
        summary = sentences
          ? sentences.slice(0, 3).join(' ').trim()
          : wikiData.extract.trim();
        wikipediaUrl = wikiData.content_urls?.desktop?.page ?? null;
        if (!description && typeof wikiData.description === 'string') {
          description = wikiData.description;
        }
        break;
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw err;
    }
  }

  const result: RegionInsight = {
    description,
    summary,
    capital,
    population,
    areaKm2,
    wikipediaUrl,
    didYouKnow,
  };

  // Only cache if we fetched actual remote data or weren't aborted
  if (!signal?.aborted) {
    insightCache.set(cacheKey, result);
  }
  return result;
}
