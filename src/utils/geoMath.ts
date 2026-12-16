import * as d3 from 'd3';

const EARTH_RADIUS_KM = 6371;

export const COMPARE_PALETTE = [
  { fill: '#2563eb', stroke: '#1e40af', label: 'Cobalt' },
  { fill: '#059669', stroke: '#047857', label: 'Emerald' },
  { fill: '#d97706', stroke: '#b45309', label: 'Amber' },
  { fill: '#7c3aed', stroke: '#5b21b6', label: 'Violet' },
  { fill: '#e11d48', stroke: '#be123c', label: 'Rose' },
] as const;

export function getCompareColor(index: number) {
  return COMPARE_PALETTE[index % COMPARE_PALETTE.length];
}

/**
 * Computes spherical great-circle distance in kilometers between [lat1, lng1] and [lat2, lng2].
 */
export function getGreatCircleDistanceKm(
  fromLatLng: [number, number],
  toLatLng: [number, number]
): number {
  const rad = d3.geoDistance(
    [fromLatLng[1], fromLatLng[0]],
    [toLatLng[1], toLatLng[0]]
  );
  return Math.round(rad * EARTH_RADIUS_KM);
}

/**
 * Computes cardinal/intercardinal compass bearing from `fromLatLng` toward `toLatLng`.
 */
export function getCompassDirection(
  fromLatLng: [number, number],
  toLatLng: [number, number]
): string {
  const lat1 = (fromLatLng[0] * Math.PI) / 180;
  const lat2 = (toLatLng[0] * Math.PI) / 180;
  const dLon = ((toLatLng[1] - fromLatLng[1]) * Math.PI) / 180;

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

  const dirs = [
    'North',
    'Northeast',
    'East',
    'Southeast',
    'South',
    'Southwest',
    'West',
    'Northwest',
  ];
  return dirs[Math.round(bearing / 45) % 8];
}

/**
 * Computes signed UTC offset in minutes for an IANA timezone string.
 */
export function getTimezoneOffsetMinutes(zone?: string): number | null {
  if (!zone) return null;
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      timeZoneName: 'shortOffset',
    }).formatToParts(now);
    const offsetStr =
      parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    if (offsetStr === 'GMT' || offsetStr === 'UTC') return 0;
    const match = offsetStr.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!match) return null;
    const sign = match[1] === '-' ? -1 : 1;
    const hrs = Number(match[2]);
    const mins = Number(match[3] ?? 0);
    return sign * (hrs * 60 + mins);
  } catch {
    return null;
  }
}

export function formatTimeDifference(
  baseZone?: string,
  targetZone?: string
): string | null {
  const baseMin = getTimezoneOffsetMinutes(baseZone);
  const targetMin = getTimezoneOffsetMinutes(targetZone);
  if (baseMin === null || targetMin === null) return null;
  const diffMin = targetMin - baseMin;
  if (diffMin === 0) return 'Same time';
  const sign = diffMin > 0 ? '+' : '−';
  const abs = Math.abs(diffMin);
  const hrs = Math.floor(abs / 60);
  const mins = abs % 60;
  if (mins === 0) return `${sign}${hrs}h`;
  return `${sign}${hrs}h ${mins}m`;
}
